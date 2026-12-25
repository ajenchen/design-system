#!/usr/bin/env node
// @font-independent: Range 與字寬只用來找一格內容的左緣(離格子左緣的距離)與右緣(靠右的欄離格子右緣的距離);靠左排的左緣、靠右排的右緣都不隨字寬變,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/Field/field.spec.md#閱讀情境 「跟一般輸入框同位置、同寬,不外伸;離標籤欄 12 | 左右各外伸 `--field-bleed`;標籤下緣 ↔ 框上緣 4(`gap-1`)」
 * @implements packages/design-system/src/components/Field/field-group.spec.md#標籤欄寬 「每一列的值從同一條線開始,才掃得過去」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#editable 閘 「範圍裡只要有一個 InlineEdit,不能改的值**一律** `editable={false}`」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#十一之一、Cell 垂直對齊 + icon canonical 「**列高**:名字與說明之間 = `--item-gap-label-desc-scanning`(2px)」
 * @gate-contract
 *   保證: 閱讀情境(field.spec.md「閱讀情境」)畫出來照規格 —— 量像素、讀瀏覽器算好的值,不看 class(M32)。期望值一律從同一份建置讀
 *         (表單欄距 = 頁面上 calc(var(--spacing) * 3)、框內字線 = 頁面上解出來的 --field-bleed、三種標籤色 = 頁面上解出來的語意色),不寫死。
 *         靜態段(不開瀏覽器):
 *         B1  欄位家族的框(field-wrapper / Textarea / InlineEdit)不寫裸 `border` 這類寫死寬度的樣式,框寬讀 --field-border-width
 *         B2  框寬補位的算式讀 --field-border-width,不寫死 1px / 2px(tagPadding、fieldViewGeometry、Textarea 行數上限、InlineEdit 命中區、
 *             LinkInput 延伸區、併排欄位組的重疊、--field-control-py-*、DataTable 第一行盒 --table-first-line 與由它推出的內距 --table-cell-py)
 *         S2  field.tsx 內縮規則寫的屬性名 = field-context.ts 的 FIELD_FRAMELESS_VALUE_ATTR;field.css 檢視態按鈕那條認的屬性名
 *             = field-context.ts 的 FIELD_FRAMELESS_ACTION_ATTR(格名「S2:沒有框的按鈕記號同名」)
 *         S3  閱讀情境的判斷只住 components/Field/field.css 一處(該檔每條規則的判斷一字不差),而且由對外彙總檔 styles/tokens.css 匯入;
 *             標籤那條三句判斷都在(就地編輯 / 組裡有 Field 層純顯示 / 不在組裡的 Field 層純顯示),沒有框的值那條只有就地編輯那一句;
 *             檢視態按鈕那條(2026-11-26 C9)只准以「這一個 Field 自己是純顯示 → 它控件槽的直接子元素」開頭,不准改認範圍
 *         S4  --field-border-width = 1px、--field-bleed = calc(框寬 + --field-px)、InlineEdit 垂直外伸與可編輯標題列讓位都讀 --field-bleed
 *         S5  用到 DataTableCellContent 的每個 .tsx(含範例與夾具):元素裡不寫死 text-fg-muted、不用 ItemContent(閱讀模式 14px)——
 *             格裡的說明行 = caption 12 + fg-secondary(第二行用 description;會換行的提示照它手寫;2026-12-04)
 *         瀏覽器段(真實情境「閱讀情境:標籤在左與標籤在上」+ 邊界「閱讀情境驗證」,淺 / 深 × 不指定 / sm / md):
 *         G1  值線:閱讀範圍每一列靜止時第一個看得見的東西(字用 DOM 文字範圍、不用字形墨跡;輸入框用內容盒)
 *             標籤在左 = 控件欄左緣 + --field-bleed(框內字線),標籤在上 = 標籤左緣,±0.5;文字列進編輯後字的位置不變 ±0.5(零跳)。
 *             InlineEdit 各範例裡的 Field 也量(取代手動探針 probe-inline-edit-align.mjs 第一組);
 *         G1-V Field 層純顯示「純顯示齊標籤驗證」21 種 × 兩種標籤位置(取代探針第二組):值齊控件欄左緣 —— 純顯示只進閱讀情境的標籤色,
 *             值不內縮(開關 / 勾選框的 ✓ 也在控件欄左緣)。其中三種是當控件的按鈕(2026-11-26 user C9;field.spec.md「閱讀情境」的
 *             「檢視態的按鈕」):沒有框的(button-link / button-text)第一個看得見的東西 = 字 / 圖示齊控件欄左緣,而且按鈕左右緣 = 內容左右緣
 *             (內距收乾淨、命中區 = 內容);有框的(button-framed)看得見的是框 → 框左緣齊控件欄左緣,而且框與左內距都還在(沒被一起收掉)
 *         G3-V 純顯示的標籤(2026-11-26,field.spec.md「閱讀情境」純顯示一段):「純顯示齊標籤驗證」42 個不在組裡的純顯示欄位(範圍 = 自己)
 *             淺 / 深各一次,標籤 = 該主題的 --fg-secondary(格名「G3-V:單獨:」);邊界夾具 VG 組(三列純顯示 + 混放一列一般輸入框)
 *             每一列標籤 = --fg-secondary,含輸入框那一列(同一個範圍只用一個標籤色;格名「G3-V:組:」)
 *         G2  標籤↔框:滑過的底色(截圖差分)與編輯中的輸入框,標籤在左時左緣 ≥ 控件欄左緣(離標籤欄 = 表單欄距 12),標籤在上時離標籤下緣 ≥ 欄內間距
 *         CONT 框(靜止 / 編輯中)不出容器的內緣(容器左右內距 ≥ --field-bleed);InlineEdit 各範例一併掃
 *         G3  三者同色:閱讀標籤 = DescriptionList dt = DataTable 表頭 = --fg-secondary(2026-12-08 BL-355 起閱讀範圍裡沒有停用的列,
 *             「停用的列 = --fg-disabled」這一半拿掉;出現停用由 G11 判紅)
 *         G4  一般表單不變:標籤 = --foreground(停用 --fg-disabled)、欄距 = 表單欄距、開關 / 勾選框在控件欄左緣、輸入框字在框內字線、列高 = 該尺寸
 *             (G3 / G4 的期望色在每一列標籤自己所在的主題下解。主題套層格:夾具裡閱讀與表單各幾列再套一層另一個主題的 data-theme,
 *             標籤色要跟著那一層 —— 格名「主題套層:」;那幾列沒真的換到另一個主題 = 儀器失效)
 *             「對基準圖」那一半不在本閘:像素基準圖只在釘死的容器裡比(本機 / 一般 runner 的字型渲染會浮動,visual-regression.yml 檔頭
 *             2026-09-22),一般表單的基準場景 = scripts/data/visual-assertions.json 的 field-mixed-control-alignment(淺 / 深;改動前就有的 story,
 *             重拍帶 reference_ref 時同一個容器比改動前後),不是 PR 必過檢查。本閘只比同一份建置算出來的值。
 *         G5  編輯中不翻轉:範圍裡唯一的就地編輯進編輯後,同範圍的標籤色、開關 / 勾選框位置、列高都不變;點外面回到靜止(取代探針的 blur-exit)
 *         G6  同組同高:閱讀範圍裡每一列的控件槽高 = 該尺寸欄位高(不指定 = sm,跟 InlineEdit 的偏好)
 *         G7  DataTable 內容線 = 表頭字(data-table.spec.md「一、Table Size」;12 的出處 uiSize.spec.md「與 --table-cell-px 的關係」):
 *             表頭字左緣 = 格子左緣 + 頁面上解出來的 --table-cell-px;每一欄第一列格裡第一個看得見的東西(字用 DOM 文字範圍、輸入框用內容盒 + 字寬、
 *             圖 / svg / 有底色或看得見的框的盒子;欄位自己的框不算)靠左欄 = 表頭字、靠右欄 = 格子右緣往內 --table-cell-px;
 *             可編輯的欄逐欄進編輯(網址欄按格裡的鉛筆)再量一次 = 靜止時(不跳)。夾具「就地編輯」(13 種型別)、「自動行高 × 就地編輯」(多行輸入)
 *             淺 / 深(深色只量靜止),「元件檢閱器」sm / lg(靜止);篩選面板「進階篩選 — 各種狀態」第一欄 Where / 唯讀 And / Or 文字標籤的字
 *             = 同一欄 And/Or 下拉框內的字(data-table.spec.md「四、UI canonical」第一點)
 *         G8 首繪:story 第一次把列交進 DOM 的那個微任務就已經是對的列高、標籤色、開關內縮
 *         G9  token:--field-bleed = --field-px + --field-border-width;就地編輯外框與輸入框畫出來的框寬 = --field-border-width;
 *             EDITABLE_TITLE_HEADER_SLOT 的 --surface-title-bleed 解出來 = --field-bleed
 *         G10 DataTable 格裡的說明行(DataTableCellContent 的兩行字;2026-12-04 user 問說明字色是否符合 SSOT、看過對照圖後定「只改顏色，字維持 12px」):
 *             用到它的四則範例(淺 / 深)+ 第一行夾具 sm / md / lg:說明行字色 = --fg-secondary、字級與行高 = text-caption
 *             (字級 = --font-caption-size;期望值都在那一格自己的位置解);名字 ↔ 說明 = --item-gap-label-desc-scanning ±0.5
 *             (BL-409,2026-12-10:兩行字改由 item-anatomy 的 ItemContent 快速找畫;修前手寫那一份是 0px)
 *         SC  範圍 = 最外層 FieldGroup:巢狀組(外層就地編輯、內層只有輸入框 N2)內層與外層同色同高,頁面上沒有範圍套在範圍裡;不在組裡的 Field 範圍是自己
 *         G11 有就地編輯的區塊裡不能改的值(inline-edit.spec.md「editable 閘」,user 2026-12-08 BL-355;區塊 = field.spec.md「閱讀情境」的範圍,
 *             判斷同 field.css:[data-field-scope] 裡有 [data-field-reading]):
 *             (a) 範圍裡(含範圍元素自己)出現停用(Field disabled 的 data-field-disabled、控件外框 data-field-mode="disabled"、原生 :disabled、
 *                 aria-disabled="true")或直接寫的 view(data-field-mode="view" —— Field 層純顯示與控件外框都掛;開關 / 勾選框的檢視 = role=img 的
 *                 沒有框的值)而且不在就地編輯([data-field-reading])裡面 → 紅,依列指名(格名「G11:停用或直接view:<頁>」;
 *                 頁 = 真實情境 / 邊界夾具 / InlineEdit 各範例;夾具與真實情境量到 0 個範圍 = 儀器失效)
 *             (b) editable={false} 的值(夾具 kind=locked:文字、開關)左緣 = 同一組第一列能改的文字值左緣 ±0.5,標籤在左(RH / LK)與標籤在上
 *                 (RV / LKV)都量;readonly 列(kind=readonly)不量對齊、也不進 G1(代價照規格寫明:標籤在上時離標籤左緣 --field-bleed)
 *             (c) ⓘ 路(產品自己提醒):夾具裡標籤帶 info 的鎖定列 —— ⓘ 在、讀屏名稱非空、鎖定的值裡沒有可聚焦的東西;
 *                 焦點放在上一列能改的值、真按 Tab → 焦點落在這一列的 ⓘ(跳過鎖定的值),浮出的說明 = ⓘ 的讀屏名稱
 *         G12 標籤欄寬(field-group.spec.md「標籤欄寬」):給了 labelWidth 的組 = 那個寬(RH / ONE / WRAP / LK / FH);
 *             沒給的組(AU 閱讀情境、AF 一般表單)整組同寬,寬 = 最長的標籤,不截短也不蓋到值(共用的組沒有上限;上限由用的元件自己定,行事曆見 calendar-month 的 DT-lang-*)
 *             組裡不是欄位的東西跟放在一般直欄裡同位置、同大小(self-* / items-* / justify-* / 組有內距時的 absolute,標籤欄照樣同寬;mt-auto / flex-1 / grow-2 / h-full … 退回直欄)
 *             列自己的樣子:組自己寫了排法(flex / block / style)、一列自己寫了寬或靠法、幾列包在 contents 裡,每一列的位置與大小跟一般直欄一樣
 *   紅: --selftest 逐一注入(每個都必須讓預期的格紅;清單與預期紅的格 = 下方 STATIC_MUTANTS / MUTANTS,本段不寫個數):
 *       靜態段(裸 border、補位寫死、屬性名不同、判斷寫兩處、field.css 兩條判斷不一致、bleed 公式、標題讓位讀 --field-px、
 *       內縮那條也認純顯示、標籤那條漏了不在組裡的純顯示、純顯示的判斷多寫一份在 field.tsx、檢視態按鈕那條改認範圍、按鈕記號改名),
 *       瀏覽器段(某一列字推 4px 只有那列紅、垂直外伸改回 12、沒有框的值不內縮、拿掉標籤判斷、判斷過寬、標籤色在範圍元素上先算好
 *       (主題套層跟不上,沒套層的列照綠)、編輯中跳字、水平框壓進標籤 1px、容器內距 12、記號只掛靜止外框、同組列高跑掉、
 *       列高晚一個計時器才到、bleed 公式只剩內距、框寬 2px、標題讓位斷開、範圍改成最近一層、純顯示補回左內距 13、
 *       表格只修 view 一半(編輯中的欄位內距回到 --table-cell-px)、只修 edit 一半(靜止的左右透明框還在)、Where 標籤左內距回到 --field-px、
 *       拿掉不在組裡的純顯示判斷、拿掉組裡的純顯示判斷、組裡逐列換色(只有純顯示那幾列變淡)、純顯示也內縮開關 / 勾選框、
 *       檢視態沒有框的按鈕沒收內距、只收左側、有框的按鈕也被收掉框與內距、
 *       格裡的說明行改回 fg-muted / 改成 14px / 只換行高 / 名字與說明間距改回 0;靜態段另有範例的說明行改回手寫 fg-muted、產品提示改用 ItemContent;
 *       G11:就地編輯的組裡開關停用、組裡一列改成 Field 層純顯示、鎖定的開關又掛沒有框的值記號(被多內縮一次)、鎖定的文字推 4px、ⓘ 拿出 Tab 順序)
 *   綠: 全部照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等 Storybook 回報渲染完成與被量的列本身出現,不睡固定時間);
 *       開不起來 / 回 0 筆 = 儀器失效(INSTRUMENT-FAIL,exit 1 並點名),不讀成通過。
 */
// 用法:node scripts/gates/browser/reading-context-invariant.mjs [--build=<dir>] [--selftest] [--report] [--static-only]
//   --report:另印量測表(水平 / 垂直 × 一般 / 滑過 / 編輯中 × 淺 / 深 × sm / md)
//   --build:量別的建置(例:改動前的建置,拿來證明首繪閘在舊寫法上會紅);不檢查建置新舊
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import {
  INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, parkPointer, requireFreshStorybookBuild, requireStorybookBuild, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3)
const SELFTEST = process.argv.includes('--selftest')
const REPORT = process.argv.includes('--report')
const STATIC_ONLY = process.argv.includes('--static-only')
const DS = 'packages/design-system/src'
const read = (rel) => fs.readFileSync(path.join(REPO, rel), 'utf8')

const near = (a, b, tol = 0.5) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol
const f2 = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
const results = []
const instrumentFails = []
const check = (id, ok, detail) => { results.push({ id, ok: Boolean(ok), detail }); if (!ok || process.env.READING_CONTEXT_VERBOSE) console.log(`${ok ? '✓' : '✗'} ${id}:${detail}`) }

// ══ 靜態段 ════════════════════════════════════════════════════════════════════════════════
const FRAME_FILES = [`${DS}/components/Field/field-wrapper.tsx`, `${DS}/components/Textarea/textarea.tsx`, `${DS}/components/InlineEdit/inline-edit.tsx`]
const COMPENSATION = [
  { file: `${DS}/components/Field/field-wrapper.tsx`, re: /_-_2px/g, what: 'tagPadding / fieldViewGeometry 的「扣 2px 邊框」寫死' },
  { file: `${DS}/components/Textarea/textarea.tsx`, re: /\+ 2px\)/g, what: 'Textarea 行數上限的「上下兩條框」寫死' },
  { file: `${DS}/components/InlineEdit/inline-edit.tsx`, re: /-inset-px\b/g, what: 'InlineEdit 命中區多蓋的一圈寫死' },
  { file: `${DS}/components/LinkInput/link-input.tsx`, re: /-inset-px\b/g, what: 'LinkInput 延伸區多蓋的一圈寫死' },
  { file: `${DS}/components/FieldControlGroup/field-control-group.tsx`, re: /-ml-px\b/g, what: '併排欄位組的重疊寫死' },
  { file: `${DS}/tokens/uiSize/uiSize.css`, re: /--field-control-py-(?:sm|md|lg):[^;]*- 1px\)/g, what: '--field-control-py-* 的框寬寫死' },
  // DataTable(2026-12-12 BL-447):框寬住第一行盒 --table-first-line(一行字 + 2 × 框寬),內距公式 --table-cell-py 由它推;兩條式子都不准出現 px 字面值
  { file: `${DS}/components/DataTable/data-table.css`, re: /--table-(?:first-line|cell-py):[^;]*\d(?:\.\d+)?px/g, what: '--table-first-line / --table-cell-py 的框寬寫死' },
]
const STATIC_FILES = [...new Set([...FRAME_FILES, ...COMPENSATION.map((c) => c.file),
  `${DS}/components/Field/field.tsx`, `${DS}/components/Field/field-context.ts`, `${DS}/components/Field/field.css`, `${DS}/styles/tokens.css`,
  `${DS}/patterns/overlay-surface/overlay-surface.tsx`])]
const codeOf = (files, file) => maskComments(files.get(file) ?? '', { path: file })
/** 讀樹裡所有 .tsx / .ts / .css(S3 判斷只住一處用;stories / 測試不算) */
function scanSources(dir = path.join(REPO, DS), out = new Map()) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) { if (entry.name !== 'node_modules') scanSources(full, out); continue }
    if (!/\.(tsx|ts|css)$/.test(entry.name) || /\.stories\.tsx$|\.test\./.test(entry.name)) continue
    out.set(path.relative(REPO, full).split(path.sep).join('/'), fs.readFileSync(full, 'utf8'))
  }
  return out
}
function staticChecks(files) {
  const out = []
  const put = (id, ok, detail) => out.push({ id, ok, detail })
  // B1 裸寬度的 border
  for (const file of FRAME_FILES) {
    const code = codeOf(files, file)
    const hits = [...code.matchAll(/(?<=['"`\s:!])border(?:-[xytrbl])?(?:-(?:px|0|2|4|8))?(?=['"`\s,\]])/g)].map((m) => m[0])
    const arbitrary = [...code.matchAll(/(?<=['"`\s:!])border(?:-[xytrbl])?-\[(?!length:var\(--field-border-width\)\])[^\]]*\]/g)].map((m) => m[0])
    put(`B1:${path.basename(file)}`, hits.length + arbitrary.length === 0, hits.length + arbitrary.length ? `寫死寬度的 border:${[...hits, ...arbitrary].join(' / ')}(改讀 border-[length:var(--field-border-width)])` : '框寬都讀 --field-border-width')
  }
  // B2 框寬補位寫死
  for (const c of COMPENSATION) {
    const n = [...codeOf(files, c.file).matchAll(c.re)].length
    put(`B2:${path.basename(c.file)}`, n === 0, n ? `${c.what} ${n} 處(改讀 --field-border-width)` : '讀 --field-border-width')
  }
  // S2 屬性名兩邊同名
  const attr = (files.get(`${DS}/components/Field/field-context.ts`) ?? '').match(/FIELD_FRAMELESS_VALUE_ATTR = '([^']+)'/)?.[1]
  const fieldTsx = files.get(`${DS}/components/Field/field.tsx`) ?? ''
  put('S2:沒有框的值記號同名', Boolean(attr) && fieldTsx.includes(`[&_[${attr}]]:ml-[var(--scope-value-inset,0px)]`),
    attr ? `field-context.ts 記號 ${attr};field.tsx 內縮規則${fieldTsx.includes(`[&_[${attr}]]`) ? '同名' : '不同名'}` : '找不到 FIELD_FRAMELESS_VALUE_ATTR')
  // 檢視態按鈕(2026-11-26 C9):Button 掛的記號(field-context.ts)= field.css 那條認的記號
  const actionAttr = (files.get(`${DS}/components/Field/field-context.ts`) ?? '').match(/FIELD_FRAMELESS_ACTION_ATTR = '([^']+)'/)?.[1]
  const fieldCssSrc = codeOf(files, `${DS}/components/Field/field.css`)
  put('S2:沒有框的按鈕記號同名', Boolean(actionAttr) && fieldCssSrc.includes(`[data-field-slot="control"] > [${actionAttr}]`),
    actionAttr ? `field-context.ts 記號 ${actionAttr};field.css 檢視態按鈕那條${fieldCssSrc.includes(`> [${actionAttr}]`) ? '同名' : '不同名'}` : '找不到 FIELD_FRAMELESS_ACTION_ATTR')
  // S3 判斷只住一處 + 進彙總檔。field.css 的效果分兩條規則寫在讀者身上(標籤 / 沒有框的值,理由在該檔檔頭),
  // 每條規則提到判斷記號(data-field-reading / data-field-mode)的選擇器都必須以允許的判斷開頭 —— 各寫各的判斷,改一條漏一條就分岔。
  // 標籤那條 = 就地編輯 + Field 層純顯示(組裡 / 不在組裡)三句都要在;沒有框的值那條只准就地編輯那一句
  //(純顯示的值本來就在控件欄左緣,field-controls.spec.md「軸一 view mode」;2026-11-26 純顯示進閱讀情境只動標籤色)
  const JUDGE = '[data-field-scope]:has([data-field-reading])'
  const VIEW_JUDGES = ['[data-field-scope]:has([data-field-orientation][data-field-mode="view"])', '[data-field-scope][data-field-mode="view"]']
  const LABEL_JUDGES = [JUDGE, ...VIEW_JUDGES]
  const owner = `${DS}/components/Field/field.css`
  const judged = [...codeOf(files, owner).matchAll(/([^{}]+)\{[^{}]*\}/g)]
    .flatMap((m) => m[1].split(',').map((s) => s.trim())).filter((s) => /data-field-(?:reading|mode)/.test(s))
  const opens = (s, judges) => judges.some((j) => s.startsWith(`${j} `))
  const labelSel = judged.filter((s) => s.endsWith('[data-field-slot="label"]'))
  const insetSel = judged.filter((s) => s.endsWith('[data-field-frameless-value]'))
  // 檢視態按鈕那條(2026-11-26 C9):判斷看這一個 Field 自己(Field 根同時有 data-field-orientation 與 data-field-mode="view"),
  // 只認它控件槽的直接子元素;改認範圍(組裡別列是純顯示就收)= 一般表單裡的按鈕也被收內距
  const ACTION_JUDGE = '[data-field-orientation][data-field-mode="view"] [data-field-slot="control"] > [data-field-frameless-action]'
  const actionSel = judged.filter((s) => s.includes('[data-field-frameless-action]'))
  const drift = [
    ...judged.filter((s) => !labelSel.includes(s) && !insetSel.includes(s) && !actionSel.includes(s)),
    ...labelSel.filter((s) => !opens(s, LABEL_JUDGES)),
    ...insetSel.filter((s) => !opens(s, [JUDGE])),
    ...actionSel.filter((s) => !(s === ACTION_JUDGE || s.startsWith(`${ACTION_JUDGE} `))),
  ]
  const missing = [
    ...LABEL_JUDGES.filter((j) => !labelSel.some((s) => s.startsWith(`${j} `))).map((j) => `標籤那條缺「${j}」`),
    ...(insetSel.some((s) => s.startsWith(`${JUDGE} `)) ? [] : [`沒有框的值那條缺「${JUDGE}」`]),
    ...(actionSel.includes(ACTION_JUDGE) ? [] : [`檢視態按鈕那條缺「${ACTION_JUDGE}」`]),
  ]
  const elsewhere = [...files].filter(([f, src]) => f !== owner && !f.startsWith(CELL_KEY)
    && /(:has\(\[data-field-reading|has-\[\[data-field-reading|:has\(\[data-field-scope|:has\(\[data-field-orientation\]\[data-field-mode|has-\[\[data-field-orientation\]\[data-field-mode|\[data-field-scope\]\[data-field-mode)/.test(maskComments(src, { path: f }))).map(([f]) => f)
  const aggregated = (files.get(`${DS}/styles/tokens.css`) ?? '').includes("@import './../components/Field/field.css';")
  put('S3:判斷只住 field.css', judged.length > 0 && drift.length === 0 && missing.length === 0 && elsewhere.length === 0 && aggregated,
    `field.css 用到判斷的選擇器 ${judged.length} 條${drift.length ? `,其中開頭不是允許的判斷:${drift.join(' / ')}` : '(標籤那條 = 就地編輯 + 純顯示、內縮那條 = 只有就地編輯、檢視態按鈕那條 = 這一個 Field 自己是純顯示)'}${missing.length ? `;${missing.join(';')}` : ''};別處 ${elsewhere.length ? elsewhere.join(', ') : '0'};彙總檔${aggregated ? '有' : '沒有'}匯入`)
  // S4 token 公式與讀者
  const ui = files.get(`${DS}/tokens/uiSize/uiSize.css`) ?? ''
  const ie = files.get(`${DS}/components/InlineEdit/inline-edit.tsx`) ?? ''
  const os = files.get(`${DS}/patterns/overlay-surface/overlay-surface.tsx`) ?? ''
  const s4 = [
    [/--field-border-width: 1px;/.test(ui), '--field-border-width 不是 1px'],
    [ui.includes('--field-bleed: calc(var(--field-border-width) + var(--field-px));'), '--field-bleed 不是 calc(var(--field-border-width) + var(--field-px))'],
    [ie.includes("'-mx-[var(--field-bleed)] w-[calc(100%_+_2_*_var(--field-bleed))]'"), 'InlineEdit 垂直外伸沒讀 --field-bleed'],
    [/EDITABLE_TITLE_HEADER_SLOT = '[^']*\[--surface-title-bleed:var\(--field-bleed\)\]/.test(os), 'EDITABLE_TITLE_HEADER_SLOT 的標題讓位沒讀 --field-bleed'],
  ].filter(([ok]) => !ok).map(([, why]) => why)
  put('S4:token 公式與讀者', s4.length === 0, s4.length ? s4.join(';') : '框寬 1px、bleed = 框寬 + 內距、外伸與標題讓位都讀 bleed')
  // S5 DataTableCellContent 裡的第二行說明 = caption 12px + fg-secondary(2026-12-04;字色出自 user「cell內的說明文字的顏色有符合 ssot 嗎？…應該都是 secondary」,
  // 字級出自 user 看過前後對照圖後的「只改顏色，字維持 12px」;data-table.spec.md「十一之一」):
  // (a) 不寫死 text-fg-muted(item-anatomy.spec.md「兩種閱讀模式」Description 顏色 = fg-secondary;color.spec.md「文字 / Icon 層級」fg-muted 只給 placeholder / caption / 弱化圖示);
  // (b) 不在格裡另放 item-anatomy 的 ItemContent —— 它預設閱讀模式,說明行 14px;格裡的兩行字由 DataTableCellContent 自己用 ItemContent 快速找畫
  //     (BL-409,2026-12-10;data-table.tsx 不在本段範圍,由瀏覽器段 G10 量)。
  // 兩行字用 `description`;會換行的產品提示(description 單行截斷)照 description 的字級字色與間距 token 手寫
  // (text-caption text-fg-secondary + mt-[var(--item-gap-label-desc-scanning)];間距由 scripts/gates/static/item-content-leading-coherence.mjs 的 (B) 守)。
  // 範圍 = 用到 DataTableCellContent 的每個 .tsx(含範例與夾具,不含 data-table.tsx 本身;它的說明行由瀏覽器段 G10 量);
  // 一個元素 = 開頭標籤到它的結束標籤(自我結束的寫法只到下一個開頭),同 data-table-invariants I57 的切法
  const cellHits = []
  for (const [key, src] of files) {
    if (!key.startsWith(CELL_KEY)) continue
    for (const m of src.matchAll(/<DataTableCellContent\b/g)) {
      const close = src.indexOf('</DataTableCellContent>', m.index)
      const next = src.indexOf('<DataTableCellContent', m.index + 1)
      const end = close >= 0 && (next < 0 || close < next) ? close : next < 0 ? m.index + 400 : next
      const body = maskComments(src, { path: key }).slice(m.index, end)
      const why = [/\btext-fg-muted\b/.test(body) && '寫死 text-fg-muted', /<ItemContent\b/.test(body) && '用 ItemContent(閱讀模式 14px)'].filter(Boolean)
      if (why.length) cellHits.push(`${key.slice(CELL_KEY.length)}:${src.slice(0, m.index).split('\n').length} ${why.join('、')}`)
    }
  }
  const cellFiles = [...files.keys()].filter((k) => k.startsWith(CELL_KEY)).length
  put('S5:格裡的說明行 caption 12 + fg-secondary', cellFiles > 0 && cellHits.length === 0,
    cellFiles === 0 ? '儀器:一個用到 DataTableCellContent 的檔都沒讀到' : cellHits.length ? `DataTableCellContent 裡:${cellHits.join(' | ')}(改用 description;會換行的提示手寫 text-caption text-fg-secondary)` : `${cellFiles} 個檔的 DataTableCellContent 裡沒有寫死 fg-muted、沒有 ItemContent`)
  return out
}
// S5 讀的檔(含範例):鍵加前綴,不混進 S3「判斷只住 field.css」掃的原始碼
const CELL_KEY = 'cell:'
function cellContentSources(dir = path.join(REPO, DS), out = new Map()) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) { if (entry.name !== 'node_modules') cellContentSources(full, out); continue }
    if (!entry.name.endsWith('.tsx') || entry.name === 'data-table.tsx') continue
    const src = fs.readFileSync(full, 'utf8')
    if (src.includes('<DataTableCellContent')) out.set(CELL_KEY + path.relative(REPO, full).split(path.sep).join('/'), src)
  }
  return out
}
function runStatic() {
  const files = new Map(STATIC_FILES.map((f) => [f, read(f)]))
  for (const [f, src] of scanSources()) if (!files.has(f)) files.set(f, src)
  for (const [f, src] of cellContentSources()) files.set(f, src)
  return { files, rows: staticChecks(files) }
}
const STATIC_MUTANTS = [
  { name: '欄位框寫回裸 border', expect: 'B1:field-wrapper.tsx', file: `${DS}/components/Field/field-wrapper.tsx`, from: "'border-[length:var(--field-border-width)] border-border'", to: "'border border-border'" },
  { name: 'InlineEdit 命中區寫回 -inset-px', expect: 'B2:inline-edit.tsx', file: `${DS}/components/InlineEdit/inline-edit.tsx`, from: '-inset-[var(--field-border-width)]', to: '-inset-px' },
  { name: 'DataTable 第一行盒的框寬寫回 2px', expect: 'B2:data-table.css', file: `${DS}/components/DataTable/data-table.css`, from: '--table-first-line: calc(1lh + 2 * var(--field-border-width));', to: '--table-first-line: calc(1lh + 2px);' },
  { name: '--field-control-py-md 寫回 − 1px', expect: 'B2:uiSize.css', file: `${DS}/tokens/uiSize/uiSize.css`, from: '--field-control-py-md: calc((var(--field-height-md) - 1lh) / 2 - var(--field-border-width));', to: '--field-control-py-md: calc((var(--field-height-md) - 1lh) / 2 - 1px);' },
  { name: '內縮規則的屬性名跟記號不同名', expect: 'S2:沒有框的值記號同名', file: `${DS}/components/Field/field.tsx`, from: '[&_[data-field-frameless-value]]', to: '[&_[data-field-frameless]]' },
  { name: '判斷多寫一份在 InlineEdit', expect: 'S3:判斷只住 field.css', file: `${DS}/components/InlineEdit/inline-edit.tsx`, from: "'relative flex min-w-0 rounded-md", to: "'[[data-field-scope]:has([data-field-reading])_&]:text-fg-secondary relative flex min-w-0 rounded-md" },
  // 2026-12-22(BL-817 同族):註解記號在字串裡、違規在後面照抓(以前從 'image/*' 剝到下一個註解結尾,多寫的那一份看不到)
  { name: '判斷多寫一份,前面有帶註解記號的字串', expect: 'S3:判斷只住 field.css', file: `${DS}/components/InlineEdit/inline-edit.tsx`, from: "'relative flex min-w-0 rounded-md", to: "'image/*', '[[data-field-scope]:has([data-field-reading])_&]:px-0', /* 說明 */ 'relative flex min-w-0 rounded-md" },
  { name: 'field.css 兩條規則的判斷不一致(只改了沒有框的值那一條)', expect: 'S3:判斷只住 field.css', file: `${DS}/components/Field/field.css`, from: '[data-field-scope]:has([data-field-reading]) [data-field-frameless-value]', to: '[data-field-scope]:has([data-field-reading][data-editing="false"]) [data-field-frameless-value]' },
  // 2026-11-26 純顯示進閱讀情境(只動標籤色):內縮那條不准認純顯示、標籤那條三句判斷缺一不可、純顯示的判斷也只住 field.css
  { name: '內縮那條也認純顯示(純顯示的開關 / 勾選框被推到框內字線)', expect: 'S3:判斷只住 field.css', file: `${DS}/components/Field/field.css`,
    from: '[data-field-scope]:has([data-field-reading]) [data-field-frameless-value] {', to: '[data-field-scope]:has([data-field-reading]) [data-field-frameless-value],\n[data-field-scope][data-field-mode="view"] [data-field-frameless-value] {' },
  { name: '標籤那條漏了不在組裡的純顯示', expect: 'S3:判斷只住 field.css', file: `${DS}/components/Field/field.css`,
    from: '[data-field-slot="label"],\n[data-field-scope][data-field-mode="view"] [data-field-slot="label"] {', to: '[data-field-slot="label"] {' },
  { name: '純顯示的判斷多寫一份在 field.tsx', expect: 'S3:判斷只住 field.css', file: `${DS}/components/Field/field.tsx`,
    from: "const LABEL_COLOR_CLASS = 'text-[color:var(--scope-label-color,var(--foreground))]'", to: "const LABEL_COLOR_CLASS = 'text-[color:var(--scope-label-color,var(--foreground))] [[data-field-scope][data-field-mode=view]_&]:text-fg-secondary'" },
  { name: '--field-bleed 只剩內距', expect: 'S4:token 公式與讀者', file: `${DS}/tokens/uiSize/uiSize.css`, from: '--field-bleed: calc(var(--field-border-width) + var(--field-px));', to: '--field-bleed: var(--field-px);' },
  { name: '標題讓位讀回 --field-px', expect: 'S4:token 公式與讀者', file: `${DS}/patterns/overlay-surface/overlay-surface.tsx`, from: '[--surface-title-bleed:var(--field-bleed)]', to: '[--surface-title-bleed:var(--field-px)]' },
  // 2026-11-26 C9 檢視態按鈕:判斷改認範圍(組裡有一列純顯示,一般表單那幾列的按鈕也被收內距)/ 記號改名(field.css 認不到)
  { name: '檢視態按鈕那條改認範圍', expect: 'S3:判斷只住 field.css', file: `${DS}/components/Field/field.css`,
    from: '[data-field-orientation][data-field-mode="view"] [data-field-slot="control"] > [data-field-frameless-action] {', to: '[data-field-scope]:has([data-field-orientation][data-field-mode="view"]) [data-field-slot="control"] > [data-field-frameless-action] {' },
  { name: '按鈕記號改名(field.css 那條認不到)', expect: 'S2:沒有框的按鈕記號同名', file: `${DS}/components/Field/field-context.ts`,
    from: "FIELD_FRAMELESS_ACTION_ATTR = 'data-field-frameless-action'", to: "FIELD_FRAMELESS_ACTION_ATTR = 'data-field-frameless-button'" },
  // 2026-12-04:影片素材庫範例的第二行改回手寫 caption + fg-muted(修前的寫法)→ S5 紅、指名那一行
  { name: '格裡的說明行改回手寫 fg-muted', expect: 'S5:格裡的說明行 caption 12 + fg-secondary', file: `${CELL_KEY}${DS}/components/DataTable/data-table.stories.tsx`,
    from: '<DataTableCellContent description={row.original.summary}><span className="font-medium">{row.original.title}</span></DataTableCellContent>',
    to: '<DataTableCellContent><span className="flex min-w-0 flex-col"><span className="truncate font-medium">{row.original.title}</span><span className="truncate text-caption text-fg-muted">{row.original.summary}</span></span></DataTableCellContent>' },
  // 2026-12-04:匯入預覽「角色」格的產品提示改回 ItemContent(db78952fd 的寫法:閱讀模式說明行 14px,第 5 列換行、列變高)→ S5 紅、指名那一行
  { name: '格裡的產品提示改用 ItemContent(14px)', expect: 'S5:格裡的說明行 caption 12 + fg-secondary', file: `${CELL_KEY}${DS}/components/DataTable/data-table.stories.tsx`,
    from: '{row.original.currentRole && <span className="mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary">目前是「{row.original.currentRole}」,匯入後會更新</span>}',
    to: '<ItemContent label={row.original.role} description={row.original.currentRole ? `目前是「${row.original.currentRole}」,匯入後會更新` : undefined} />' },
]

const staticBase = runStatic()
if (SELFTEST) {
  let staticCaught = 0
  const baseRed = staticBase.rows.filter((r) => !r.ok)
  if (baseRed.length) { console.log(`✗ 靜態段現況就紅(對照組無從比較):${baseRed.map((r) => `${r.id} ${r.detail}`).join(';')}`) }
  for (const m of STATIC_MUTANTS) {
    const files = new Map(staticBase.files)
    const src = files.get(m.file) ?? ''
    if (!src.includes(m.from)) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER} 靜態對照組「${m.name}」的注入點不在(${m.file})—— 先修對照組`); continue }
    files.set(m.file, src.replace(m.from, m.to))
    const redRows = staticChecks(files).filter((r) => !r.ok)
    const red = redRows.map((r) => r.id)
    const ok = red.includes(m.expect)
    if (ok) staticCaught++
    // 印出預期那一格的細節:紅之外還要指名(哪個檔哪一行、為什麼)
    console.log(`${ok ? '✓' : '✗'} 靜態對照組「${m.name}」:紅的格 ${red.join(' / ') || '(無)'}${ok ? `(${redRows.find((r) => r.id === m.expect).detail})` : ''}`)
  }
  if (staticCaught !== STATIC_MUTANTS.length || baseRed.length) { console.log('✗ reading-context selftest:靜態段對照組沒照預期'); process.exit(1) }
} else {
  for (const r of staticBase.rows) check(r.id, r.ok, r.detail)
}
if (STATIC_ONLY) {
  const failed = results.filter((r) => !r.ok)
  console.log(failed.length ? `✗ reading-context 靜態段 ${failed.length} 格失敗` : `✅ reading-context 靜態段 PASS(${staticBase.rows.length} 格)`)
  process.exit(failed.length ? 1 : 0)
}

// ══ 瀏覽器段 ══════════════════════════════════════════════════════════════════════════════
const buildArg = arg('build')
const STATIC = buildArg ? path.resolve(process.cwd(), buildArg) : path.join(REPO, 'storybook-static')
requireStorybookBuild(path.join(STATIC, 'index.json'))
if (!buildArg) {
  requireFreshStorybookBuild(STATIC, [
    `${DS}/components/Field`, `${DS}/components/InlineEdit`, `${DS}/components/Switch/switch.tsx`, `${DS}/components/Checkbox/checkbox.tsx`,
    `${DS}/tokens/uiSize/uiSize.css`, `${DS}/styles/tokens.css`, `${DS}/patterns/overlay-surface/overlay-surface.tsx`,
    `${DS}/components/DataTable`, `${DS}/components/Textarea/textarea.tsx`, `${DS}/components/Button/button.tsx`,
    `${DS}/patterns/element-anatomy/item-anatomy.tsx`,
  ])
}
const TITLE_SLOT_CLASS = (read(`${DS}/patterns/overlay-surface/overlay-surface.tsx`).match(/EDITABLE_TITLE_HEADER_SLOT = '([^']+)'/) ?? [])[1] ?? ''
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html', snapshot: true })
const index = JSON.parse(fs.readFileSync(path.join(server.servedRoot ?? STATIC, 'index.json'), 'utf8'))
const entries = Object.values(index.entries).filter((e) => e.type === 'story')
const storyId = (re) => entries.find((e) => re.test(e.id))?.id
const STORY = {
  detail: storyId(/field-展示--reading-context-detail$/u),
  fixture: storyId(/field-展示--reading-context-contract$/u),
  view: storyId(/field-展示--view-alignment-contract$/u),
  table: storyId(/datatable-展示--pinned-columns$/u),
  dtEdit: storyId(/datatable-展示--inline-edit$/u),
  dtAuto: storyId(/datatable-展示--row-auto-height-inline-edit$/u),
  dtInspector: storyId(/datatable-設計規格--inspector$/u),
  dtFilter: storyId(/datatable-展示--filter-panel-states$/u),
  // G10:用 DataTableCellContent 兩行字的範例 + 第一行夾具(test-only,sm / md / lg 用 tblcfg 組)
  dtMembers: storyId(/datatable-展示--row-height-middle-members$/u),
  dtCustomCells: storyId(/datatable-展示--row-auto-height-custom-cells$/u),
  dtImport: storyId(/datatable-展示--cell-errors-import-preview$/u),
  dtThumbs: storyId(/datatable-展示--row-height-standard-thumbnails$/u),
  dtFirstLine: storyId(/datatable-展示--first-line-matrix$/u),
}
const SWEEP = entries.filter((e) => /\/InlineEdit\//.test(e.importPath ?? '') && !/--commit-on-host-unmount$/.test(e.id)).map((e) => e.id)

const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
const context = await browser.newContext({ viewport: { width: 1400, height: 1100 }, deviceScaleFactor: 2 })
const page = await context.newPage()

// ── 頁面端(evaluate 序列化傳入,不得引用外部變數)────────────────────────────────────────
// 首繪紀錄(網址帶 rcFirstFrame=1 才裝):MutationObserver 第一次看到 RH 卡的列時就量 —— React 交出 DOM 之後的那個微任務
const FIRST_FRAME_INIT = () => {
  if (!location.search.includes('rcFirstFrame=1')) return
  window.__readingFirstFrame = null
  const measure = () => {
    if (window.__readingFirstFrame) return true
    const rows = [...document.querySelectorAll('[data-reading-set="RH"] [data-probe][data-kind]')]
    if (rows.length < 7) return false
    window.__readingFirstFrame = rows.map((f) => {
      const slot = f.querySelector('[data-field-slot="control"]')
      const fv = f.querySelector('[data-field-frameless-value]')
      return { kind: f.dataset.kind, h: slot?.getBoundingClientRect().height ?? NaN, color: getComputedStyle(f.querySelector('[data-field-slot="label"]')).color,
        inset: fv ? fv.getBoundingClientRect().left - slot.getBoundingClientRect().left : null }
    })
    return true
  }
  const mo = new MutationObserver(() => { if (measure()) mo.disconnect() })
  mo.observe(document, { subtree: true, childList: true })
}
// 對照組:開關 / 勾選列的列高晚一個計時器才到(網址帶 rcLate=1 才裝;排在首繪紀錄之前裝 → 同一批回呼裡先跑)
const LATE_INIT = () => {
  if (!location.search.includes('rcLate=1')) return
  const mo = new MutationObserver(() => {
    const slots = [...document.querySelectorAll('[data-reading-set="RH"] [data-kind="switch"] [data-field-slot="control"], [data-reading-set="RH"] [data-kind="checkbox"] [data-field-slot="control"]')]
    if (slots.length < 2) return
    mo.disconnect()
    for (const s of slots) s.style.setProperty('min-height', 'var(--field-height-md)', 'important')
    setTimeout(() => { for (const s of slots) s.style.removeProperty('min-height') }, 0)
  })
  mo.observe(document, { subtree: true, childList: true })
}
await page.addInitScript(LATE_INIT)
await page.addInitScript(FIRST_FRAME_INIT)

const ROWS_READY = () => document.querySelectorAll('[data-reading-set] [data-probe][data-kind]').length >= 7
/** 量一頁:每列的標籤、控件槽、值線、外框、範圍;頁面上的參照值 */
const PROBE = (titleSlotClass) => {
  const body = document.body
  const resolveLen = (expr) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;visibility:hidden;width:${expr}`; body.appendChild(el); const v = parseFloat(getComputedStyle(el).width); el.remove(); return v }
  const resolveColor = (expr) => { const el = document.createElement('span'); el.style.color = expr; body.appendChild(el); const v = getComputedStyle(el).color; el.remove(); return v }
  const rect = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height } }
  const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c)
  const painted = (el) => {
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false
    return el.tagName === 'svg' || el.tagName === 'IMG' || !clear(cs.backgroundColor)
      || ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && !clear(cs[`border${k}Color`]))
  }
  const contentLeft = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) }
  // 控件槽裡第一個看得見的東西:字 = DOM 文字範圍左緣(不是字形墨跡);輸入框 = 內容盒左緣;元素 = 畫得出來的盒子
  const firstVisible = (slot, kind) => {
    // 唯讀(readonly)的值也是原生輸入框裡的字(field-controls.spec.md「readonly native input」:有值仍走原生 input)—— 灰底框本身不算值
    if (kind === 'input' || kind === 'readonly') { const i = slot.querySelector('input, textarea'); return i ? contentLeft(i) : null }
    const rects = []
    const walker = document.createTreeWalker(slot, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      if (n.nodeType === 3) {
        if (!n.textContent.trim()) continue
        const r = document.createRange(); r.selectNodeContents(n)
        for (const rr of r.getClientRects()) if (rr.width > 0 && rr.height > 0) rects.push(rr)
      } else if (n !== slot && painted(n)) {
        const rr = n.getBoundingClientRect(); if (rr.width > 1 && rr.height > 1) rects.push(rr)
      }
    }
    return rects.length ? Math.min(...rects.map((r) => r.left)) : null
  }
  // 框的容器 = 最近一個會裁切或畫得出來的祖先(Field / FieldGroup 本身不算);內緣 = padding box
  const containerOf = (el) => {
    for (let n = el.parentElement; n && n !== body; n = n.parentElement) {
      if (n.hasAttribute('data-field-orientation') || n.hasAttribute('data-field-group') || n.hasAttribute('data-field-slot')) continue
      const cs = getComputedStyle(n)
      if (cs.overflowX !== 'visible' || painted(n)) { const r = n.getBoundingClientRect(); return { left: r.left + parseFloat(cs.borderLeftWidth), right: r.right - parseFloat(cs.borderRightWidth), tag: n.dataset.readingSet ?? n.tagName } }
    }
    return { left: 0, right: document.documentElement.clientWidth, tag: 'viewport' }
  }
  // 標籤自己所在主題的三種期望色:在標籤裡放一個暫時的 span 解 var() —— 範圍裡再套一層 data-theme 時,期望色是那一層的
  const themedColors = (label) => {
    const s = document.createElement('span'); label.appendChild(s)
    const at = (expr) => { s.style.color = expr; return getComputedStyle(s).color }
    const out = { fg: at('var(--foreground)'), fgSecondary: at('var(--fg-secondary)'), fgDisabled: at('var(--fg-disabled)') }
    s.remove(); return out
  }
  // 標籤欄(G12):標籤不換行時要多寬(複製一份量,不動畫面)、字畫到哪、有沒有被切
  const labelBox = (f, label) => {
    const range = document.createRange(); range.selectNodeContents(label)
    const lines = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1)
    const copy = label.cloneNode(true); copy.removeAttribute('id'); copy.style.cssText = 'position:absolute;visibility:hidden;width:max-content;max-width:none;white-space:nowrap'
    f.append(copy); const natural = copy.getBoundingClientRect().width; copy.remove()
    const cut = [label, ...label.querySelectorAll('*')].some((el) => { const cs = getComputedStyle(el); return cs.textOverflow === 'ellipsis' || (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) })
    return { natural, textRight: Math.max(...lines.map((r) => r.right)), cut }
  }
  const rows = [...document.querySelectorAll('[data-reading-set] [data-probe][data-kind]')].map((f) => {
    const label = f.querySelector(':scope > [data-field-slot="label"]')
    const slot = f.querySelector('[data-field-slot="control"]')
    const scope = f.closest('[data-field-scope]')
    const frame = f.querySelector('[data-editing="false"]')
    const fv = f.querySelector('[data-field-frameless-value]')
    const cs = getComputedStyle(f)
    // 範圍與標籤之間(含這一列、含標籤本身,不含範圍)有沒有另一層主題邊界
    let nestedTheme = false
    if (scope && label) for (let n = label; n && n !== scope; n = n.parentElement) if (n.hasAttribute('data-theme')) { nestedTheme = true; break }
    return {
      set: f.closest('[data-reading-set]').dataset.readingSet, probe: f.dataset.probe, kind: f.dataset.kind, orientation: f.dataset.fieldOrientation,
      disabled: f.hasAttribute('data-field-disabled'),
      // readonly 列真的是唯讀(控件外框 data-field-mode="readonly"):夾具寫 mode="readonly";BL-364 前在 Field 裡只寫原生 readOnly 會輸給 Field 的預設 edit、畫成可編輯框
      readonlyResolved: f.dataset.kind === 'readonly' ? Boolean(slot?.querySelector('[data-field-mode="readonly"]')) : null,
      label: label ? { ...rect(label), color: getComputedStyle(label).color } : null,
      labelBox: label && f.dataset.fieldOrientation === 'horizontal' ? labelBox(f, label) : null,
      expect: label ? themedColors(label) : null, nestedTheme,
      slot: slot ? rect(slot) : null,
      valueLeft: slot ? firstVisible(slot, f.dataset.kind) : null,
      framelessLeft: fv ? fv.getBoundingClientRect().left : null,
      frame: frame ? { ...rect(frame), borderLeft: parseFloat(getComputedStyle(frame).borderLeftWidth), marginLeft: parseFloat(getComputedStyle(frame).marginLeft), container: containerOf(frame) } : null,
      inputBorder: f.dataset.kind === 'input' && f.querySelector('[data-field-mode="edit"]') ? parseFloat(getComputedStyle(f.querySelector('[data-field-mode="edit"]')).borderLeftWidth) : null,
      columnGap: parseFloat(cs.columnGap), rowGap: parseFloat(cs.rowGap),
      scopeIsGroup: scope ? scope.hasAttribute('data-field-group') : null, scopeIsSelf: scope === f,
      scopeNested: scope ? Boolean(scope.parentElement?.closest('[data-field-scope]')) : null,
    }
  })
  const dt = document.querySelector('[data-reading-set="REF"] dt')
  // 可編輯標題列的讓位:套上 EDITABLE_TITLE_HEADER_SLOT 的 class(同一份建置產生的樣式),量 --surface-title-bleed 解出來多寬
  const slotProbe = document.createElement('div'); slotProbe.setAttribute('data-title-slot-probe', ''); slotProbe.className = titleSlotClass
  const inner = document.createElement('div'); inner.style.cssText = 'position:absolute;visibility:hidden;width:var(--surface-title-bleed, 0px)'
  slotProbe.appendChild(inner); body.appendChild(slotProbe)
  const titleBleed = inner.getBoundingClientRect().width; slotProbe.remove()
  return {
    rows,
    nestedScopes: document.querySelectorAll('[data-field-scope] [data-field-scope]').length,
    refs: {
      formGap: resolveLen('calc(var(--spacing) * 3)'),
      fieldPx: resolveLen('var(--field-px)'), borderWidth: resolveLen('var(--field-border-width)'), bleed: resolveLen('var(--field-bleed)'),
      heights: { sm: resolveLen('var(--field-height-sm)'), md: resolveLen('var(--field-height-md)'), lg: resolveLen('var(--field-height-lg)') },
      fg: resolveColor('var(--foreground)'), fgSecondary: resolveColor('var(--fg-secondary)'), fgDisabled: resolveColor('var(--fg-disabled)'),
      dtColor: dt ? getComputedStyle(dt).color : null, titleBleed,
    },
    firstFrame: window.__readingFirstFrame ?? null,
  }
}

async function open(id, { theme = 'light', size = 'unset', args = null, label = id, css = null, dom = null, flags = '', waitFor = ROWS_READY, probe = PROBE, probeArg = TITLE_SLOT_CLASS } = {}) {
  if (!id) { instrumentFails.push({ cell: label, detail: '找不到 story(改名了?)' }); return null }
  const argsQuery = args ?? (size !== 'unset' ? `size:${size}` : null)
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=${encodeURIComponent(`theme:${theme};density:md`)}${argsQuery ? `&args=${encodeURIComponent(argsQuery)}` : ''}${flags}`
  try {
    const opened = await openStory(page, url, {
      waitFor, settleFrames: 6, notFound: server.notFound, label, probe, probeArg,
      // 指標停到不會觸發滑過的地方再量:導覽不會移動滑鼠,上一頁停的位置換了版面可能剛好落在某個就地編輯框上(滑過底色會被當成值)
      beforeSettle: async (p) => { await parkPointer(p); if (css) await p.addStyleTag({ content: css }); if (dom) await p.evaluate(dom) },
    })
    return opened.probe
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFails.push({ cell: label, detail: error.message })
    return null
  }
}
const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
const shot = async (clip) => PNG.sync.read(await page.screenshot({ clip, animations: 'disabled', caret: 'hide' }))
/** 兩張同區域截圖:回傳有變的像素的最左 / 最上(CSS px) */
function diffBounds(a, b, clip, scale = 2) {
  let minX = Infinity, minY = Infinity, count = 0
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 4
    if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > 4) { count++; if (x < minX) minX = x; if (y < minY) minY = y }
  }
  return count ? { left: clip.x + minX / scale, top: clip.y + minY / scale, count } : null
}

// LK / LKV(2026-12-08 BL-355,取代原本的停用列 DIS):不能改的值 —— editable={false} 的文字與開關、標籤旁 ⓘ、一列 readonly
const READING = ['RH', 'RV', 'ONE', 'WRAP', 'N2', 'S1', 'LK', 'LKV', 'AU']
const FORM = ['FH', 'FV', 'AF']
// G12 標籤欄:給了 labelWidth 的組(夾具與真實情境都寫 112;N2 的內層組自己沒給,不列)、沒給的組
const FIXED_LABEL = { sets: ['RH', 'ONE', 'WRAP', 'LK', 'FH'], px: 112 }
const AUTO_LABEL = ['AU', 'AF']
// G12 其他東西:AF 那一組複製一份(真的 FieldGroup 與 Field 根),加一塊帶 class 的東西;對照 = 同一份東西放在一般直欄(行內 display: flex)。
// shared = 標籤欄照樣同寬;要吃掉剩下的高的那幾種退回直欄,不看;
// anyTop = 不比上緣(一般直欄裡 items-end 也把欄位縮窄、折行,上面幾列變高;欄位照規格撐滿整組)
const GROUP_OTHERS = [
  { name: 'self-start', child: 'self-start', shared: true }, { name: 'self-center', child: 'self-center', shared: true }, { name: 'self-end', child: 'self-end', shared: true },
  { name: '沒寫', child: '', shared: true }, { name: '組寫items-end', group: 'items-end', child: '', shared: true, anyTop: true }, { name: '組寫justify-between', group: 'justify-between', child: '', shared: true },
  { name: '組寫justify-around', group: 'justify-around', child: '', shared: true }, { name: '組寫justify-evenly', group: 'justify-evenly', child: '', shared: true },
  { name: '組有內距的absolute', group: 'relative p-4', child: 'absolute top-0 right-0', shared: true }, { name: '組有內距的absolute只管上下', group: 'relative p-4', child: 'absolute inset-y-0', shared: true },
  ...['mt-auto', 'm-auto', 'flex-1', 'flex-2', 'flex-[2]', 'grow', 'grow-2', 'basis-40', 'h-full', 'h-1/2'].map((child) => ({ name: child, child })),
]
function measureGroupOthers(cases) {
  // 這幾個 class 沒有範例用到時 Storybook 不會產生它們的樣式:照 Tailwind 的定義補上,兩邊都吃得到
  const utilities = document.head.appendChild(document.createElement('style'))
  utilities.textContent = `@layer utilities { .self-start { align-self: flex-start } .self-center { align-self: center } .self-end { align-self: flex-end } .items-end { align-items: flex-end }
    .justify-between { justify-content: space-between } .justify-around { justify-content: space-around } .justify-evenly { justify-content: space-evenly }
    .relative { position: relative } .p-4 { padding: 16px } .absolute { position: absolute } .top-0 { top: 0 } .right-0 { right: 0 } .inset-y-0 { inset-block: 0 } .mt-auto { margin-top: auto } .m-auto { margin: auto }
    .flex-1 { flex: 1 } .flex-2, .flex-\\[2\\] { flex: 2 } .grow { flex-grow: 1 } .grow-2 { flex-grow: 2 } .basis-40 { flex-basis: 160px } .h-full { height: 100% } .h-1\\/2 { height: 50% } }`
  const source = document.querySelector('[data-reading-set="AF"] [data-field-group]')
  const build = ({ group = '', child }, plain) => {
    const box = source.cloneNode(true)
    box.className += ` ${group}`
    box.style.height = '480px'
    if (plain) { box.style.display = 'flex'; box.style.flexDirection = 'column' } else box.setAttribute('data-probe-group', '')
    const other = document.createElement('div')
    other.className = child
    other.textContent = '新增'
    box.append(other)
    source.after(box)
    const at = box.getBoundingClientRect(), b = other.getBoundingClientRect()
    const lines = [...box.querySelectorAll(':scope > * [data-field-slot="control"]')].map((e) => e.getBoundingClientRect().left)
    box.remove()
    return { rect: [b.left - at.left, b.top - at.top, b.width, b.height], lines }
  }
  const measured = cases.map((c) => { const real = build(c, false); return { ...c, got: real.rect, want: build(c, true).rect, lines: [real.lines[0], real.lines.at(-1)] } })
  utilities.remove()
  return measured
}
// G12 列自己的樣子:同樣複製 AF 那一組,改組的 class / style、最後一列的 class,或把後面幾列包進 contents;每一列的左、上、寬、高跟放在一般直欄一樣。
// line = 'own':標籤各算各的(控件左緣也跟一般直欄一樣);'shared':控件照樣同一條線;'last':只有最後一列自己算
const GROUP_ROWS = [
  ...['flex flex-col', 'md:flex', 'block', 'flex-col-reverse'].map((group) => ({ name: `組寫${group}`, group, line: 'own' })), { name: '組的style寫flex', style: 'flex', line: 'own' },
  ...['max-w-[200px]', 'w-1/2', 'size-64', 'self-start', 'mx-auto', 'ml-auto'].map((row) => ({ name: `列寫${row}`, row, line: 'last' })),
  { name: '列的style寫minWidth', rowStyle: 'min-width: 0px', line: 'shared' }, { name: '列寫w-full', row: 'w-full', line: 'shared' }, { name: '包一層contents', wrap: 'class', line: 'shared' }, { name: '包一層style的contents', wrap: 'style', line: 'shared' },
]
function measureGroupRows(cases) {
  const utilities = document.head.appendChild(document.createElement('style'))
  utilities.textContent = `@layer utilities { .flex, .md\\:flex { display: flex } .flex-col { flex-direction: column } .flex-col-reverse { flex-direction: column-reverse } .size-64 { width: 256px; height: 256px } .mx-auto { margin-inline: auto } .ml-auto { margin-left: auto } .block { display: block } .contents { display: contents } .max-w-\\[200px\\] { max-width: 200px } .w-1\\/2 { width: 50% } .w-full { width: 100% } .self-start { align-self: flex-start } }`
  const source = document.querySelector('[data-reading-set="AF"] [data-field-group]')
  const build = ({ group = '', row = '', rowStyle = '', style = '', wrap }, plain) => {
    const box = source.cloneNode(true)
    box.className += ` ${group}`
    const rows = [...box.children].filter((e) => e.hasAttribute('data-field-label-auto'))
    if (row) rows.at(-1).className += ` ${row}`
    if (rowStyle) rows.at(-1).style.cssText += rowStyle
    if (wrap) { const outer = document.createElement('div'); if (wrap === 'class') outer.className = 'contents'; else outer.style.display = 'contents'; rows[1].before(outer); outer.append(...rows.slice(1)) }
    if (plain) { box.removeAttribute('data-field-group'); if (group !== 'block') box.style.cssText = `display: flex; flex-direction: ${group === 'flex-col-reverse' ? 'column-reverse' : 'column'}` } else { box.setAttribute('data-probe-rows', ''); box.style.display = style }
    source.after(box)
    const at = box.getBoundingClientRect()
    const read = rows.map((e) => { const b = e.getBoundingClientRect(); return { rect: [b.left - at.left, b.top - at.top, b.width, b.height], line: e.querySelector('[data-field-slot="control"]').getBoundingClientRect().left - at.left } })
    box.remove()
    return read
  }
  const measured = cases.map((c) => ({ ...c, got: build(c, false), want: build(c, true) }))
  utilities.remove()
  return measured
}
// Field 層純顯示的組(閱讀情境只動標籤色;不進 READING —— 值線、同組同高是就地編輯的效果,純顯示不套)
const VIEW_GROUP = ['VG']
const RUNS = [
  { theme: 'light', size: 'unset' }, { theme: 'light', size: 'sm' }, { theme: 'light', size: 'md' },
  { theme: 'dark', size: 'unset' }, { theme: 'dark', size: 'sm' }, { theme: 'dark', size: 'md' },
]
const tableHeaderColor = {}
const report = []

/** 靜態量測(每個 run 一次):G1 / G3 / G4 / G6 / G8 / G9 / SC / CONT */
function judgeStatic(p, run, { only = null } = {}) {
  const tag = `${run.theme}/${run.size}`
  const want = (g) => !only || only.includes(g)
  const { rows, refs } = p
  if (rows.length < 7) { instrumentFails.push({ cell: tag, detail: `只量到 ${rows.length} 列` }); return }
  const readingH = refs.heights[run.size === 'md' ? 'md' : 'sm']
  const formH = refs.heights[run.size === 'sm' ? 'sm' : 'md']
  const reading = rows.filter((r) => READING.includes(r.set))
  const form = rows.filter((r) => FORM.includes(r.set))
  const line = (r) => (r.orientation === 'horizontal' ? r.slot.left + refs.bleed : r.label.left)
  // readonly 列不量值線(inline-edit.spec.md「editable 閘」:readonly 可用、代價是標籤在上時字離標籤左緣 --field-bleed;量了等於把代價判成錯)
  if (want('G1')) for (const r of reading.filter((x) => x.kind !== 'readonly')) {
    if (!r.slot || !r.label || r.valueLeft == null) { check(`G1:${r.probe}`, false, `${tag} 控件槽 / 標籤 / 值沒量到`); continue }
    check(`G1:${r.probe}`, near(r.valueLeft, line(r)), `${tag} 值左緣 − 值線(${r.orientation === 'horizontal' ? '控件欄左緣 + 框內字線' : '標籤左緣'})= ${f2(r.valueLeft - line(r))}`)
  }
  if (want('G3')) {
    if (p.refs.dtColor != null) check(`G3:dt:${run.theme}`, refs.dtColor === refs.fgSecondary, `${tag} DescriptionList dt ${refs.dtColor} vs --fg-secondary ${refs.fgSecondary}`)
    if (tableHeaderColor[run.theme]) check(`G3:表頭:${run.theme}`, tableHeaderColor[run.theme] === refs.fgSecondary, `${tag} DataTable 表頭 ${tableHeaderColor[run.theme]} vs --fg-secondary ${refs.fgSecondary}`)
    // 期望色在標籤自己所在的主題下解(r.expect);主題套層的列格名多「主題套層:」。
    // 閱讀範圍裡一律次要色:2026-12-08 起有就地編輯的範圍裡不放停用的列(停用列 = 停用色那一半拿掉;出現停用由 G11 判紅)
    for (const r of reading) {
      const ex = r.expect ?? refs
      check(`G3:${r.nestedTheme ? '主題套層:' : ''}${r.probe}`, r.label?.color === ex.fgSecondary,
        `${tag}${r.nestedTheme ? '(這一列套了另一層主題)' : ''} 閱讀標籤 ${r.label?.color} vs --fg-secondary ${ex.fgSecondary}`)
    }
    // G3-V 組:Field 層純顯示的組(VG)整組 = 次要色,混放的一般輸入框那一列也是(同一個範圍只用一個標籤色)。
    // 值線 / 列高不在這裡量:純顯示只動標籤色,值齊控件欄左緣由 G1-V 量
    if (rows.some((r) => r.set === 'N2')) {
      const vg = rows.filter((r) => VIEW_GROUP.includes(r.set))
      if (vg.length !== 4 || !vg.some((r) => r.kind !== 'view')) instrumentFails.push({ cell: 'G3-V 組', detail: `${tag} 邊界夾具的純顯示組量到 ${vg.length} 列(應 4 列,含 1 列一般輸入框)` })
      for (const r of vg) {
        const ex = r.expect ?? refs
        const want_ = r.disabled ? ex.fgDisabled : ex.fgSecondary
        check(`G3-V:組:${r.probe}`, r.label?.color === want_,
          `${tag} 純顯示組${r.kind === 'view' ? '' : '(混放的一般輸入框)'}標籤 ${r.label?.color} vs ${r.disabled ? '--fg-disabled' : '--fg-secondary'} ${want_}`)
      }
    }
  }
  if (want('G4')) for (const r of form) {
    const ex = r.expect ?? refs
    check(`G4:色:${r.nestedTheme ? '主題套層:' : ''}${r.probe}`, r.label?.color === (r.disabled ? ex.fgDisabled : ex.fg),
      `${tag}${r.nestedTheme ? '(這一列套了另一層主題)' : ''} 表單標籤 ${r.label?.color} vs ${r.disabled ? '--fg-disabled' : '--foreground'} ${r.disabled ? ex.fgDisabled : ex.fg}`)
    if (r.orientation === 'horizontal') check(`G4:欄距:${r.probe}`, near(r.columnGap, refs.formGap), `${tag} 表單欄距 ${f2(r.columnGap)} vs ${f2(refs.formGap)}`)
    const expectLeft = r.kind === 'input' ? r.slot.left + refs.bleed : r.slot.left
    check(`G4:位置:${r.probe}`, near(r.valueLeft, expectLeft), `${tag} 值左緣 − ${r.kind === 'input' ? '框內字線' : '控件欄左緣'} = ${f2(r.valueLeft - expectLeft)}`)
    check(`G4:列高:${r.probe}`, near(r.slot.height, formH), `${tag} 控件槽高 ${f2(r.slot.height)} vs ${run.size === 'sm' ? 'sm' : 'md'} ${f2(formH)}`)
  }
  if (want('G6')) for (const set of READING) {
    const hs = reading.filter((r) => r.set === set).map((r) => r.slot?.height)
    if (!hs.length) continue
    check(`G6:${set}`, hs.every((h) => near(h, readingH)), `${tag} 控件槽高 ${[...new Set(hs.map(f2))].join(' / ')} vs ${run.size === 'md' ? 'md' : 'sm'} ${f2(readingH)}`)
  }
  if (want('SC') && rows.some((r) => r.set === 'N2')) {
    check('SC:不巢狀', p.nestedScopes === 0, `${tag} 套在另一個範圍裡的範圍 ${p.nestedScopes} 個`)
    const n2 = rows.filter((r) => r.set === 'N2')
    const colors = [...new Set(n2.map((r) => r.label?.color))], hs = [...new Set(n2.map((r) => f2(r.slot?.height)))]
    check('SC:N2', n2.length === 3 && n2.every((r) => r.scopeIsGroup && !r.scopeNested) && colors.length === 1 && colors[0] === refs.fgSecondary && hs.length === 1,
      `${tag} 內外層標籤色 ${colors.join(' / ')}、列高 ${hs.join(' / ')}(範圍 = 最外層 FieldGroup:${n2.map((r) => (r.scopeIsGroup ? 'group' : 'self')).join(' ')})`)
    const s1 = rows.find((r) => r.set === 'S1')
    if (s1) check('SC:S1', s1.scopeIsSelf, `${tag} 不在組裡的 Field 範圍 = ${s1.scopeIsSelf ? '自己' : '別人'}`)
  }
  // G11 (b):editable={false} 的值(kind=locked)左緣 = 同一組第一列能改的文字值左緣(直接比兩列,不經值線公式);readonly 列不量
  if (want('G11')) {
    for (const set of READING) {
      const locked = reading.filter((r) => r.set === set && r.kind === 'locked')
      if (!locked.length) continue
      const ref = reading.find((r) => r.set === set && r.kind === 'text')
      if (!ref || ref.valueLeft == null) { instrumentFails.push({ cell: `G11 對齊 ${set}`, detail: `${tag} 這一組有鎖定的值卻沒有能改的文字值當對照` }); continue }
      for (const r of locked) {
        check(`G11:對齊:${r.probe}`, r.valueLeft != null && near(r.valueLeft, ref.valueLeft),
          `${tag} 鎖定的值(editable={false})左緣 − 同組能改的「${ref.probe.split(':')[1]}」= ${f2(r.valueLeft - ref.valueLeft)}(標籤${r.orientation === 'horizontal' ? '在左' : '在上'})`)
      }
    }
    // 儀器:真情境(RH / RV)與夾具(LK / LKV)兩種標籤位置各要有鎖定的值,否則「兩種排列都量」沒量到
    for (const pair of [['RH', 'RV'], ['LK', 'LKV']]) {
      if (!reading.some((r) => pair.includes(r.set))) continue
      const miss = pair.filter((s) => !reading.some((r) => r.set === s && r.kind === 'locked'))
      if (miss.length) instrumentFails.push({ cell: 'G11 對齊', detail: `${tag} ${miss.join(' / ')} 沒有鎖定的值(kind=locked),標籤在左 / 在上沒量全` })
    }
    // 夾具自證:標成 readonly 的列真的畫成唯讀(否則量到的「代價」是可編輯框的,2026-12-08 實作時就踩過:<Input readOnly> 在 Field 裡是可編輯)
    for (const r of reading.filter((x) => x.kind === 'readonly' && !x.readonlyResolved)) {
      instrumentFails.push({ cell: `G11 readonly ${r.probe}`, detail: `${tag} 標成 readonly 的列控件不是 data-field-mode="readonly"(在 Field 裡要寫 mode="readonly")` })
    }
    if (REPORT) for (const r of reading.filter((x) => x.kind === 'readonly')) {
      report.push({ run: tag, set: r.set, row: r.probe.split(':')[1], kind: r.kind, state: '一般(readonly 代價,不判)', valueLine: r.valueLeft - line(r), height: r.slot.height })
    }
  }
  // G12 標籤欄(field-group.spec.md「標籤欄寬」):給了 labelWidth 就是那個寬;沒給 = 整組同寬、寬 = 最長的標籤,不截短
  if (want('G12')) {
    const column = (r) => r.slot.left - r.label.left - r.columnGap
    for (const set of FIXED_LABEL.sets) {
      const mine = rows.filter((r) => r.set === set)
      if (mine.length) check(`G12:給了寬:${set}`, mine.every((r) => near(column(r), FIXED_LABEL.px) && near(r.columnGap, refs.formGap)), `${tag} 標籤欄 ${[...new Set(mine.map((r) => f2(column(r))))].join(' / ')}(寫的是 ${FIXED_LABEL.px})`)
    }
    for (const set of AUTO_LABEL) {
      const mine = rows.filter((r) => r.set === set)
      if (!mine.length) continue
      const widest = Math.max(...mine.map((r) => r.labelBox.natural))
      check(`G12:等寬:${set}`, mine.every((r) => near(r.slot.left, mine[0].slot.left)), `${tag} 控件左緣 ${mine.map((r) => f2(r.slot.left)).join(' / ')}(規格:同一條線)`)
      check(`G12:最長:${set}`, mine.every((r) => near(column(r), widest, 1)), `${tag} 標籤欄 ${[...new Set(mine.map((r) => f2(column(r))))].join(' / ')}(最長的標籤 ${f2(widest)})`)
      const cut = mine.filter((r) => r.labelBox.cut || r.labelBox.textRight > r.slot.left - r.columnGap + 0.5)
      check(`G12:不截短:${set}`, cut.length === 0, `${tag} 被切或超出標籤欄的:${cut.map((r) => r.probe).join('、') || '無'}`)
    }
  }
  if (want('G9')) {
    check(`G9:公式:${tag}`, near(refs.bleed, refs.fieldPx + refs.borderWidth, 0.01), `--field-bleed ${f2(refs.bleed)} vs --field-px ${f2(refs.fieldPx)} + --field-border-width ${f2(refs.borderWidth)}`)
    const frames = rows.filter((r) => r.frame).map((r) => r.frame.borderLeft)
    const inputs = rows.filter((r) => r.kind === 'input' && Number.isFinite(r.inputBorder)).map((r) => r.inputBorder)
    if (frames.length) check(`G9:框寬:${tag}`, frames.every((w) => near(w, refs.borderWidth, 0.01)) && inputs.every((w) => near(w, refs.borderWidth, 0.01)),
      `就地編輯外框 ${[...new Set(frames.map(f2))].join(' / ')}、輸入框 ${[...new Set(inputs.map(f2))].join(' / ') || '(本頁無)'} vs --field-border-width ${f2(refs.borderWidth)}`)
    check(`G9:標題讓位:${tag}`, near(refs.titleBleed, refs.bleed, 0.01), `EDITABLE_TITLE_HEADER_SLOT 的 --surface-title-bleed ${f2(refs.titleBleed)} vs --field-bleed ${f2(refs.bleed)}`)
  }
  if (want('CONT')) for (const r of rows.filter((x) => x.frame && x.frame.marginLeft < 0)) {
    const c = r.frame.container
    check(`CONT:${r.probe}`, r.frame.left >= c.left - 0.5 && r.frame.right <= c.right + 0.5, `${tag} 框 ${f2(r.frame.left)}–${f2(r.frame.right)} vs 容器(${c.tag})內緣 ${f2(c.left)}–${f2(c.right)}`)
  }
  if (want('G8') && p.firstFrame) {
    const ff = p.firstFrame
    const insets = ff.filter((r) => r.inset != null).map((r) => r.inset)
    const colors = [...new Set(ff.map((r) => r.color))]
    check(`G8:${tag}`, ff.every((r) => near(r.h, readingH)) && colors.length === 1 && colors[0] === refs.fgSecondary && insets.length === 2 && insets.every((x) => near(x, refs.bleed)),
      `第一次交出 DOM 時:控件槽高 ${[...new Set(ff.map((r) => f2(r.h)))].join(' / ')}(應 ${f2(readingH)})、標籤色 ${colors.join(' / ')}、開關 / 勾選框內縮 ${insets.map(f2).join(' / ')}(應 ${f2(refs.bleed)})`)
  }
  if (REPORT && (p.rows.some((r) => r.set === 'RH'))) {
    for (const set of ['RH', 'RV']) for (const r of rows.filter((x) => x.set === set)) {
      report.push({ run: tag, set, row: r.probe.split(':')[1], kind: r.kind, state: '一般', valueLine: r.valueLeft - line(r), height: r.slot.height, color: r.label.color === refs.fgSecondary ? 'fg-secondary' : r.label.color })
    }
  }
}

/** 互動量測(滑過 / 編輯中):G1 進編輯、G2、CONT(編輯中)、G5 */
async function judgeInteractive(p, run, probes, { only = null } = {}) {
  const tag = `${run.theme}/${run.size}`
  const want = (g) => !only || only.includes(g)
  const byProbe = Object.fromEntries(p.rows.map((r) => [r.probe, r]))
  const sel = (probe) => `[data-probe="${probe}"]`
  for (const probe of probes) {
    const r0 = byProbe[probe]
    if (!r0?.frame) { instrumentFails.push({ cell: `互動:${probe}`, detail: `${tag} 找不到這一列或它的就地編輯外框` }); continue }
    const fresh = await page.evaluate((s) => {
      const f = document.querySelector(s); f.scrollIntoView({ block: 'center', inline: 'nearest' })
      const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom } }
      return { label: r(f.querySelector(':scope > [data-field-slot="label"]')), frame: r(f.querySelector('[data-editing="false"]')), slot: r(f.querySelector('[data-field-slot="control"]')) }
    }, sel(probe))
    const dy = fresh.slot.top - r0.slot.top
    const r = { ...r0, label: fresh.label, frame: { ...r0.frame, ...fresh.frame }, slot: { ...r0.slot, ...fresh.slot }, valueLeft: r0.valueLeft }
    const horizontal = r.orientation === 'horizontal'
    const labelColumnRight = r.slot.left - r.columnGap
    const need = horizontal ? p.refs.formGap : r.rowGap
    // 滑過:截圖差分
    if (want('G2')) {
      const clip = { x: Math.max(0, r.label.left - 16), y: Math.max(0, Math.min(r.label.top, r.frame.top) - 4), width: Math.max(r.frame.right, r.label.right) - r.label.left + 32, height: Math.max(r.frame.bottom, r.label.bottom) - Math.min(r.label.top, r.frame.top) + 8 }
      await parkPointer(page); await settle()
      const before = await shot(clip)
      await page.hover(`${sel(probe)} [data-editing="false"]`, { force: true }); await settle()
      const after = await shot(clip)
      await parkPointer(page); await settle()
      const d = diffBounds(before, after, clip)
      if (!d) { check(`G2:滑過:${probe}`, false, `${tag} 滑過前後畫面沒變(滑過底色沒畫出來?)`) } else {
        const gap = horizontal ? d.left - labelColumnRight : d.top - r.label.bottom
        check(`G2:滑過:${probe}`, gap >= need - 0.5, `${tag} 滑過底色離標籤 ${f2(gap)}(${horizontal ? '標籤欄右緣 → 底色左緣' : '標籤下緣 → 底色上緣'},應 ≥ ${f2(need)})`)
        if (REPORT) report.push({ run: tag, set: r.set, row: probe.split(':')[1], kind: r.kind, state: '滑過', labelToFrame: gap, bgLeftMinusLabel: horizontal ? null : d.left - r.label.left })
      }
    }
    // 編輯中:點進去 → 量 → Esc 取消
    if (want('G2') || want('G1') || want('CONT')) {
      const clicked = await page.click(`${sel(probe)} [data-editing="false"] button`, { force: true, timeout: 5000 }).then(() => true, () => false)
      const edit = clicked && await page.waitForSelector(`${sel(probe)} [data-editing="true"]`, { timeout: 5000 }).catch(() => null)
      if (!edit) { instrumentFails.push({ cell: `編輯:${probe}`, detail: `${tag} 點了沒進編輯` }); continue }
      await settle()
      const m = await page.evaluate((s) => {
        const box = document.querySelector(`${s} [data-editing="true"]`)
        const chrome = box?.querySelector('[data-field-mode="edit"]') ?? box?.querySelector('input, textarea')
        const ctl = box?.querySelector('input, textarea')
        if (!chrome) return null
        const f = chrome.getBoundingClientRect()
        let textLeft = null
        if (ctl) { const c = ctl.getBoundingClientRect(), cs = getComputedStyle(ctl); textLeft = c.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) }
        // 容器(同 PROBE containerOf)
        let cont = { left: 0, right: document.documentElement.clientWidth, tag: 'viewport' }
        for (let n = box.parentElement; n && n !== document.body; n = n.parentElement) {
          if (n.hasAttribute('data-field-orientation') || n.hasAttribute('data-field-group') || n.hasAttribute('data-field-slot')) continue
          const cs = getComputedStyle(n), clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c)
          const paintedN = !clear(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && !clear(cs[`border${k}Color`]))
          if (cs.overflowX !== 'visible' || paintedN) { const rr = n.getBoundingClientRect(); cont = { left: rr.left + parseFloat(cs.borderLeftWidth), right: rr.right - parseFloat(cs.borderRightWidth), tag: n.dataset.readingSet ?? n.tagName }; break }
        }
        return { textLeft, frame: { left: f.left, top: f.top, right: f.right }, cont }
      }, sel(probe))
      // Esc 一次少一層:自訂控件的選單 / 日曆開著時第一下只關它,下一下才取消編輯(inline-edit.spec.md「退出 edit 態」)
      let restored = null
      for (let i = 0; i < 3 && !restored; i++) {
        await page.keyboard.press('Escape')
        restored = await page.waitForSelector(`${sel(probe)} [data-editing="false"]`, { timeout: 1500 }).catch(() => null)
      }
      await parkPointer(page)
      if (!restored) { instrumentFails.push({ cell: `編輯:${probe}`, detail: `${tag} 按 Esc 三下沒回到靜止` }); return }
      if (!m) { instrumentFails.push({ cell: `編輯:${probe}`, detail: `${tag} 編輯中找不到輸入框` }); continue }
      // 截圖前捲動過:靜態量的值線要換到同一個捲動位置(水平位置不隨垂直捲動改變)
      if (want('G1') && r.kind === 'text' && m.textLeft != null) check(`G1:編輯:${probe}`, near(m.textLeft, r.valueLeft), `${tag} 進編輯後字的左緣 − 靜止時 = ${f2(m.textLeft - r.valueLeft)}(零跳)`)
      if (want('G2')) {
        const gap = horizontal ? m.frame.left - labelColumnRight : m.frame.top - r.label.bottom
        check(`G2:編輯:${probe}`, gap >= need - 0.5, `${tag} 編輯中的框離標籤 ${f2(gap)}(應 ≥ ${f2(need)})`)
        if (REPORT) report.push({ run: tag, set: r.set, row: probe.split(':')[1], kind: r.kind, state: '編輯中', labelToFrame: gap, textJump: m.textLeft != null ? m.textLeft - r.valueLeft : null })
      }
      if (want('CONT')) check(`CONT:編輯:${probe}`, m.frame.left >= m.cont.left - 0.5 && m.frame.right <= m.cont.right + 0.5, `${tag} 編輯中的框 ${f2(m.frame.left)}–${f2(m.frame.right)} vs 容器(${m.cont.tag})內緣 ${f2(m.cont.left)}–${f2(m.cont.right)}`)
      void dy
    }
  }
}

/** G5:範圍裡唯一的就地編輯進編輯 → 同範圍不翻轉;點外面回到靜止 */
async function judgeNoFlip(run, set, probe, { only = null, after = null } = {}) {
  const tag = `${run.theme}/${run.size}`
  if (only && !only.includes('G5')) return
  if (after) await page.evaluate(after)
  const snap = () => page.evaluate((s) => [...document.querySelectorAll(`[data-reading-set="${s}"] [data-probe]`)].map((f) => {
    const slot = f.querySelector('[data-field-slot="control"]'); const fv = f.querySelector('[data-field-frameless-value]')
    return { probe: f.dataset.probe, color: getComputedStyle(f.querySelector(':scope > [data-field-slot="label"]')).color, h: Math.round(slot.getBoundingClientRect().height * 100) / 100,
      inset: fv ? Math.round((fv.getBoundingClientRect().left - slot.getBoundingClientRect().left) * 100) / 100 : null }
  }), set)
  const before = await snap()
  const clicked = await page.click(`[data-probe="${probe}"] [data-editing="false"] button`, { force: true, timeout: 5000 }).then(() => true, () => false)
  const edit = clicked && await page.waitForSelector(`[data-probe="${probe}"] [data-editing="true"]`, { timeout: 5000 }).catch(() => null)
  if (!edit) { instrumentFails.push({ cell: `G5:${probe}`, detail: `${tag} 點了沒進編輯` }); return }
  await settle()
  // 連正在編輯的那一列一起比(範圍裡只有它一列時,翻轉只看得到它自己的標籤色)
  const during = await snap()
  const changed = during.filter((x) => JSON.stringify(x) !== JSON.stringify(before.find((b) => b.probe === x.probe)))
  check(`G5:${set}`, changed.length === 0 && during.length === before.length, `${tag} 進編輯後同範圍各列(含編輯中那列)${changed.length ? `變了:${changed.map((x) => `${x.probe} ${JSON.stringify(before.find((b) => b.probe === x.probe))} → ${JSON.stringify(x)}`).join(';')}` : '標籤色、開關內縮、列高都不變'}`)
  // 點範圍外的空白處(卡片左上角的內距)→ 回到靜止(取代探針的 blur-exit)
  const box = await page.evaluate((s) => { const r = document.querySelector(`[data-reading-set="${s}"]`).getBoundingClientRect(); return { x: r.left + 4, y: r.top + 4 } }, set)
  await page.mouse.click(box.x, box.y)
  const back = await page.waitForSelector(`[data-probe="${probe}"] [data-editing="false"]`, { timeout: 5000 }).catch(() => null)
  check(`G5:點外面回靜止:${set}`, Boolean(back), `${tag} 點範圍外空白後 ${back ? '回到靜止' : '仍在編輯(殘留)'}`)
  await parkPointer(page)
}

/** G1-V / G3-V 單獨:Field 層純顯示「純顯示齊標籤驗證」(21 種 × 兩種標籤位置,都不在組裡 = 範圍是自己):值齊控件欄左緣、標籤 = 次要色 */
const VIEW_READY = () => Boolean(document.querySelector('[data-view-case="radio"] [data-field-slot="control"]'))
const VIEW_PROBE = () => {
  const visible = (el) => {
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false
    const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c)
    return el.tagName === 'svg' || el.tagName === 'IMG' || !clear(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && !clear(cs[`border${k}Color`]))
  }
  const rows = []
  for (const wrap of document.querySelectorAll('[data-view-orientation]')) for (const f of wrap.querySelectorAll('[data-view-case]')) {
    const label = f.querySelector('[data-field-slot="label"]'), ctrl = f.querySelector('[data-field-slot="control"]')
    if (!label || !ctrl) { rows.push({ orient: wrap.dataset.viewOrientation, key: f.dataset.viewCase, missing: true }); continue }
    const rects = []
    const walker = document.createTreeWalker(ctrl, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      if (n.nodeType === 3) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const rr of r.getClientRects()) if (rr.width > 0 && rr.height > 0) rects.push(rr) }
      else if (n !== ctrl && visible(n)) { const rr = n.getBoundingClientRect(); if (rr.width > 0 && rr.height > 0) rects.push(rr) }
    }
    if (!rects.length) { rows.push({ orient: wrap.dataset.viewOrientation, key: f.dataset.viewCase, empty: true }); continue }
    const left = Math.min(...rects.map((r) => r.left)), firstTop = Math.min(...rects.map((r) => r.top))
    const firstLine = rects.filter((r) => r.top < firstTop + 4)
    const center = (Math.min(...firstLine.map((r) => r.top)) + Math.max(...firstLine.map((r) => r.bottom))) / 2
    const sizer = document.createElement('div'); sizer.style.height = 'var(--field-height-md)'; ctrl.appendChild(sizer)
    const fieldHeight = sizer.getBoundingClientRect().height; sizer.remove()
    const c = ctrl.getBoundingClientRect(), l = label.getBoundingClientRect()
    // 期望色在標籤自己所在的主題下解(同 PROBE themedColors)
    const s = document.createElement('span'); label.appendChild(s); s.style.color = 'var(--fg-secondary)'; const fgSecondary = getComputedStyle(s).color; s.remove()
    // 當控件的按鈕(2026-11-26 C9):按鈕盒左右緣、左框寬、左內距;內容(字 / 圖示,不含按鈕自己的框)左右緣
    const btn = ctrl.querySelector(':scope > button')
    let button = null
    if (btn) {
      const b = btn.getBoundingClientRect(), bcs = getComputedStyle(btn)
      const inner = rects.filter((r) => !(r.left === b.left && r.right === b.right && r.top === b.top))
      button = { left: b.left, right: b.right, borderLeft: parseFloat(bcs.borderLeftWidth), paddingLeft: parseFloat(bcs.paddingLeft),
        contentLeft: inner.length ? Math.min(...inner.map((r) => r.left)) : NaN, contentRight: inner.length ? Math.max(...inner.map((r) => r.right)) : NaN }
    }
    rows.push({ orient: wrap.dataset.viewOrientation, key: f.dataset.viewCase, labelTag: label.tagName, dx: left - c.left, labelDx: l.left - c.left, dy: center - (c.top + fieldHeight / 2),
      color: getComputedStyle(label).color, fgSecondary, scopeIsSelf: f.closest('[data-field-scope]') === f, button })
  }
  return rows
}
function judgeView(rows, { theme = 'light', geometry = true } = {}) {
  if (!rows || rows.length !== 42) { instrumentFails.push({ cell: `G1-V ${theme}`, detail: `純顯示齊標籤驗證量到 ${rows?.length ?? 0} 格(應 21 × 2 = 42)` }); return }
  for (const r of rows) {
    const id = `G1-V:${r.orient}/${r.key}`
    if (r.missing || r.empty) { check(id, false, r.missing ? '找不到標籤或控件欄' : '控件欄裡沒有可見內容'); continue }
    // G3-V 單獨:不在組裡的純顯示欄位,範圍是自己 → 標籤 = 次要色(field.spec.md「閱讀情境」;:has() 不含自己,field.css 另寫一句)
    check(`G3-V:單獨:${theme}:${r.orient}/${r.key}`, r.scopeIsSelf && r.color === r.fgSecondary,
      `${theme} 純顯示標籤 ${r.color} vs --fg-secondary ${r.fgSecondary}${r.scopeIsSelf ? '' : '(這一格的範圍不是它自己 —— 夾具被包進組裡了)'}`)
    if (!geometry) continue
    const errs = []
    if (Math.abs(r.dx) > 0.5) errs.push(`值左緣離控件欄左緣 ${f2(r.dx)}`)
    if (r.orient === 'vertical' && Math.abs(r.labelDx) > 0.5) errs.push(`標籤左緣離控件欄左緣 ${f2(r.labelDx)}`)
    if (r.key !== 'textarea' && Math.abs(r.dy) > 1) errs.push(`第一行中線離 欄位高 / 2 ${f2(r.dy)}`)
    if (r.labelTag !== 'SPAN') errs.push(`純顯示的標籤是 <${r.labelTag.toLowerCase()}>(應為 span)`)
    // 當控件的按鈕(field.spec.md「閱讀情境」的「檢視態的按鈕」):沒有框的 → 按鈕左右緣 = 內容左右緣(內距收乾淨,命中區 = 內容);
    // 有框的 → 框與左內距都還在(框是它看得見的邊界,不跟著收)。按鈕格找不到按鈕 = 夾具壞了
    if (r.key.startsWith('button-')) {
      const b = r.button
      if (!b) errs.push('控件欄裡找不到當控件的按鈕')
      else if (r.key === 'button-framed') {
        if (!(b.borderLeft > 0) || !(b.paddingLeft > 0)) errs.push(`有框的按鈕框 / 左內距被收掉(左框 ${f2(b.borderLeft)}、左內距 ${f2(b.paddingLeft)})`)
      } else {
        if (!near(b.left, b.contentLeft)) errs.push(`沒有框的按鈕左緣離內容 ${f2(b.contentLeft - b.left)}`)
        if (!near(b.right, b.contentRight)) errs.push(`沒有框的按鈕右緣離內容 ${f2(b.right - b.contentRight)}`)
      }
    }
    check(id, errs.length === 0, errs.join(';') || `dx ${f2(r.dx)} / dy ${f2(r.dy)}`)
  }
}

/** InlineEdit 各範例(取代探針第一組):Field 裡的就地編輯值線 + 框不出容器 */
const SWEEP_PROBE = () => {
  const bleed = (() => { const el = document.createElement('div'); el.style.cssText = 'position:absolute;width:var(--field-bleed)'; document.body.appendChild(el); const v = el.getBoundingClientRect().width; el.remove(); return v })()
  const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c)
  const painted = (el) => { const cs = getComputedStyle(el); return el.tagName === 'svg' || el.tagName === 'IMG' || !clear(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && !clear(cs[`border${k}Color`])) }
  const out = []
  for (const frame of document.querySelectorAll('[data-editing="false"]')) {
    const field = frame.closest('[data-field-orientation]')
    let cont = { left: 0, right: document.documentElement.clientWidth, tag: 'viewport' }
    for (let n = frame.parentElement; n && n !== document.body; n = n.parentElement) {
      if (n.hasAttribute('data-field-orientation') || n.hasAttribute('data-field-group') || n.hasAttribute('data-field-slot')) continue
      const cs = getComputedStyle(n)
      if (cs.overflowX !== 'visible' || painted(n)) { const r = n.getBoundingClientRect(); cont = { left: r.left + parseFloat(cs.borderLeftWidth), right: r.right - parseFloat(cs.borderRightWidth), tag: n.tagName }; break }
    }
    const fr = frame.getBoundingClientRect()
    let valueLeft = null, label = null
    if (field) {
      const lab = field.querySelector(':scope > [data-field-slot="label"]'), slot = field.querySelector('[data-field-slot="control"]')
      const rects = []
      const walker = document.createTreeWalker(frame, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
      for (let n = walker.currentNode; n; n = walker.nextNode()) {
        if (n.nodeType === 3) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const rr of r.getClientRects()) if (rr.width > 0 && rr.height > 0) rects.push(rr) }
        else if (n !== frame && n.tagName !== 'BUTTON' && painted(n)) { const rr = n.getBoundingClientRect(); if (rr.width > 1 && rr.height > 1) rects.push(rr) }
      }
      valueLeft = rects.length ? Math.min(...rects.map((r) => r.left)) : null
      label = lab ? { left: lab.getBoundingClientRect().left, text: lab.textContent.trim() } : null
      out.push({ orientation: field.dataset.fieldOrientation, label, valueLeft, line: field.dataset.fieldOrientation === 'horizontal' ? slot.getBoundingClientRect().left + bleed : label?.left, frame: { left: fr.left, right: fr.right }, cont, bleeds: parseFloat(getComputedStyle(frame).marginLeft) < 0 })
    } else out.push({ orientation: null, frame: { left: fr.left, right: fr.right }, cont, bleeds: parseFloat(getComputedStyle(frame).marginLeft) < 0 })
  }
  return out
}

// ── G11:有就地編輯的區塊裡不能改的值(inline-edit.spec.md「editable 閘」)──────────────────────────
/** 頁面端:每個有就地編輯的範圍裡,停用或直接寫的 view(不在就地編輯裡面)依列列出;另回範圍數(0 = 量不到) */
const LOCK_SCAN = () => {
  const scopes = [...document.querySelectorAll('[data-field-scope]')].filter((s) => s.querySelector('[data-field-reading]'))
  const rowName = (el) => {
    const f = el.closest('[data-field-orientation]')
    if (!f) return `(範圍元素 ${el.tagName.toLowerCase()})`
    return f.dataset.probe ?? f.querySelector(':scope > [data-field-slot="label"]')?.textContent.trim() ?? '(沒有標籤的列)'
  }
  const hits = new Map()
  const put = (el, why) => { const k = rowName(el); hits.set(k, [...new Set([...(hits.get(k) ?? []), why])]) }
  const DISABLED = [['[data-field-disabled]', 'Field disabled'], ['[data-field-mode="disabled"]', '控件停用'], [':disabled', '原生 disabled'], ['[aria-disabled="true"]', 'aria-disabled']]
  const VIEW = [['[data-field-orientation][data-field-mode="view"]', 'Field 層純顯示 mode="view"'], ['[data-field-mode="view"]:not([data-field-orientation])', '控件直接 mode="view"'],
    ['[data-field-frameless-value][role="img"]', '開關 / 勾選框直接 mode="view"']]
  for (const scope of scopes) {
    const all = [scope, ...scope.querySelectorAll('*')]
    for (const [sel, why] of DISABLED) for (const el of all) if (el.matches(sel)) put(el, why)
    for (const [sel, why] of VIEW) for (const el of all) if (el.matches(sel) && !el.closest('[data-field-reading]')) put(el, why)
  }
  return { scopes: scopes.length, hits: [...hits].map(([row, why]) => ({ row, why })) }
}
async function judgeLockScan(name, { requireScope = true } = {}) {
  const s = await page.evaluate(LOCK_SCAN)
  if (!s.scopes) { if (requireScope) instrumentFails.push({ cell: `G11 ${name}`, detail: '頁面上沒有任何有就地編輯的範圍' }); return 0 }
  check(`G11:停用或直接view:${name}`, s.hits.length === 0,
    s.hits.length ? `有就地編輯的範圍裡:${s.hits.map((h) => `${h.row}(${h.why.join('、')})`).join(';')} —— 不能改的值一律 editable={false}` : `${s.scopes} 個有就地編輯的範圍裡沒有停用、沒有直接寫的 view`)
  return s.scopes
}

/** G11 (c):夾具裡標籤帶 ⓘ 的鎖定列 —— 從上一列能改的值真按 Tab,焦點要落在這一列的 ⓘ(鎖定的值沒有焦點、被跳過),浮出的說明 = ⓘ 的讀屏名稱 */
const INFO_ROWS = [{ probe: 'LK:客戶', from: 'LK:摘要' }, { probe: 'LKV:行事曆', from: 'LKV:地點' }]
async function judgeLockInfo(tag) {
  for (const { probe, from } of INFO_ROWS) {
    const pre = await page.evaluate(({ probe, from }) => {
      const row = document.querySelector(`[data-probe="${probe}"]`), prev = document.querySelector(`[data-probe="${from}"] [data-editing="false"] button`)
      const info = row?.querySelector(':scope > [data-field-slot="label"] [data-slot="info-tooltip"]')
      const focusables = row ? [...row.querySelectorAll('[data-field-slot="control"] :is(button, a[href], input, select, textarea, [tabindex])')].filter((el) => el.tabIndex >= 0) : []
      if (prev) prev.focus()
      return { row: Boolean(row), prev: Boolean(prev), info: info ? { name: info.getAttribute('aria-label') ?? '', tabIndex: info.tabIndex } : null, focusables: focusables.length, focused: document.activeElement === prev }
    }, { probe, from })
    if (!pre.row || !pre.prev) { instrumentFails.push({ cell: `G11 ⓘ ${probe}`, detail: `${tag} 找不到這一列或上一列能改的值` }); continue }
    if (!pre.info) { check(`G11:ⓘ:${probe}`, false, `${tag} 標籤旁沒有 ⓘ(editable={false} 不是停用,ⓘ 應照常出現)`); continue }
    await page.keyboard.press('Tab'); await settle()
    // 讀「開著的」那一個提示(內容層 data-state 以 open 結尾;上一列關掉中的浮層不算)。ⓘ 的說明跟它的名稱同字,
    // DS 刻意不掛 aria-describedby(tooltip.tsx「說明跟名稱同字」,免得讀屏念兩次)—— 讀屏念的是名稱,所以比「浮出的字 = 名稱」
    const tip = await page.waitForFunction(() => {
      const open = [...document.querySelectorAll('[role="tooltip"]')].filter((t) => /open$/.test(t.closest('[data-state]')?.getAttribute('data-state') ?? ''))
      return open.length ? open.map((t) => t.textContent.trim()).join(' | ') : null
    }, null, { timeout: 3000 }).then((h) => h.jsonValue(), () => null)
    const now = await page.evaluate((probe) => {
      const a = document.activeElement
      return { onInfo: Boolean(a?.matches('[data-slot="info-tooltip"]') && a.closest(`[data-probe="${probe}"]`)), at: a ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `「${a.getAttribute('aria-label')}」` : ''}` : '(無)' }
    }, probe)
    const errs = []
    if (!pre.info.name) errs.push('ⓘ 沒有讀屏名稱')
    if (pre.focusables) errs.push(`鎖定的值裡有 ${pre.focusables} 個可聚焦的東西`)
    if (!now.onInfo) errs.push(`從「${from.split(':')[1]}」按 Tab 焦點落在 ${now.at},不是這一列的 ⓘ`)
    if (now.onInfo && tip !== pre.info.name) errs.push(`聚焦 ⓘ 浮出的說明「${tip ?? '(沒出現)'}」≠ 讀屏名稱「${pre.info.name}」`)
    check(`G11:ⓘ:${probe}`, errs.length === 0, `${tag} ${errs.join(';') || `Tab 跳過鎖定的值落在 ⓘ,說明「${pre.info.name}」浮出、讀屏念同一句`}`)
    await page.keyboard.press('Escape'); await parkPointer(page)
    await page.evaluate(() => document.activeElement?.blur())
    await page.waitForSelector('[role="tooltip"]', { state: 'detached', timeout: 3000 }).catch(() => {})
  }
}

async function readTableHeader(theme, css = null) {
  const color = await open(STORY.table, { theme, label: `DataTable 表頭 ${theme}`, css, waitFor: () => Boolean(document.querySelector('[role="columnheader"]')),
    probe: () => { const h = document.querySelector('[role="columnheader"]'); const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) return getComputedStyle(n.parentElement).color; return null }, probeArg: null })
  if (!color) instrumentFails.push({ cell: `G3 表頭 ${theme}`, detail: '讀不到 DataTable 表頭的字色' })
  tableHeaderColor[theme] = color
}

const DETAIL_TEXT = ['RH:摘要', 'RV:地點']
const FIXTURE_TEXT = ['ONE:備註', 'WRAP:備註', 'S1:標題']
// 主題套層:這幾列(Field 根)再套一層另一個主題的 data-theme —— 範圍(FieldGroup)與標籤之間多一個主題邊界。
// 閱讀(就地編輯那列、開關那列、鎖定的開關那列)與表單(標籤在左 / 在上、停用列)各取幾列;其餘列不套,當同一頁的對照
// (2026-12-08 前閱讀那一半取的是停用列 DIS:同步到客服系統;BL-355 起閱讀範圍裡沒有停用列,換成同名的鎖定列)
const THEME_NEST_ROWS = ['ONE:備註', 'ONE:公開', 'LK:同步到客服系統', 'FH:專案名稱', 'FH:專案代號', 'FV:專案名稱']
/** G12 其他東西:頁面還停在邊界夾具時量(judgeStatic 只看讀回的列,這一段要再放東西進頁面) */
async function judgeGroupOthers(run) {
  const tag = `${run.theme}/${run.size}`
  for (const o of await page.evaluate(measureGroupOthers, GROUP_OTHERS)) {
    check(`G12:其他東西:${o.name}`, o.got.every((n, i) => (o.anyTop && i === 1) || near(n, o.want[i])), `${tag} 左、上、寬、高 ${o.got.map(f2).join(' / ')};一般直欄裡 ${o.want.map(f2).join(' / ')}`)
    if (o.shared) check(`G12:其他東西:${o.name}:標籤欄`, near(o.lines[0], o.lines[1]), `${tag} 兩列控件左緣 ${o.lines.map(f2).join(' / ')}(旁邊有別的東西,標籤欄照樣同寬)`)
  }
  for (const o of await page.evaluate(measureGroupRows, GROUP_ROWS)) {
    const say = (rows) => rows.map((r) => `${r.rect.map(f2).join(' / ')}(控件 ${f2(r.line)})`).join(' | ')
    if (o.got.length < 2) { instrumentFails.push({ cell: `G12 列 ${o.name}`, detail: `${tag} 只有 ${o.got.length} 列` }); continue }
    check(`G12:列:${o.name}`, o.got.every((r, i) => r.rect.every((n, k) => near(n, o.want[i].rect[k])) && near(r.line, o.line === 'own' || (o.line === 'last' && i === o.got.length - 1) ? o.want[i].line : o.got[0].line)), `${tag} 左、上、寬、高 ${say(o.got)};一般直欄 ${say(o.want)}`)
  }
}
const BLOCKS = {
  async themeNest({ css, runs = [{ theme: 'light', size: 'unset' }, { theme: 'dark', size: 'unset' }] } = {}) {
    for (const run of runs) {
      const other = run.theme === 'light' ? 'dark' : 'light'
      const dom = `(() => { for (const probe of ${JSON.stringify(THEME_NEST_ROWS)}) document.querySelector('[data-probe="' + probe + '"]')?.setAttribute('data-theme', ${JSON.stringify(other)}) })()`
      const p = await open(STORY.fixture, { ...run, label: `邊界夾具(主題套層 ${other})${run.theme}/${run.size}`, css, dom })
      if (!p) continue
      // 儀器:那幾列真的換到另一個主題(期望色跟頁面不同),否則「主題套層」格量的其實是同一個主題
      for (const probe of THEME_NEST_ROWS) {
        const r = p.rows.find((x) => x.probe === probe)
        if (!r?.nestedTheme || !r.expect || r.expect.fg === p.refs.fg) instrumentFails.push({ cell: `主題套層:${probe}`, detail: `${run.theme}/${run.size} 這一列沒套到另一層主題(期望色 ${r?.expect?.fg} vs 頁面 ${p.refs.fg})` })
      }
      judgeStatic(p, run, { only: ['G3', 'G4'] })
    }
  },
  async statics({ css, dom, only, flags = '', runs = RUNS }) {
    for (const run of runs) for (const id of [STORY.detail, STORY.fixture]) {
      const p = await open(id, { ...run, label: `${id === STORY.detail ? '真實情境' : '邊界夾具'} ${run.theme}/${run.size}`, css, dom, flags: id === STORY.detail && run.size === 'unset' ? `&rcFirstFrame=1${flags}` : flags })
      if (p) judgeStatic(p, run, { only })
      if (p && id === STORY.fixture && (!only || only.includes('G12'))) await judgeGroupOthers(run)
      // G11 (a):停用 / 直接寫的 view 與主題、尺寸無關,每頁只在第一個 run 掃一次
      if (p && (!only || only.includes('G11')) && run === runs[0]) await judgeLockScan(id === STORY.detail ? '真實情境' : '邊界夾具')
    }
  },
  // G11 (c):ⓘ 路(淺色、不指定尺寸;鍵盤與讀屏跟主題無關)
  async lockInfo({ css = null, dom = null } = {}) {
    const run = { theme: 'light', size: 'unset' }
    const p = await open(STORY.fixture, { ...run, label: `邊界夾具(ⓘ)${run.theme}/${run.size}`, css, dom })
    if (p) await judgeLockInfo(`${run.theme}/${run.size}`)
  },
  async interactive({ css, dom, only, runs = [{ theme: 'light', size: 'unset' }, { theme: 'light', size: 'md' }, { theme: 'dark', size: 'sm' }], fixture = true, after = null }) {
    for (const run of runs) {
      const p = await open(STORY.detail, { ...run, label: `真實情境(互動)${run.theme}/${run.size}`, css, dom })
      if (p) await judgeInteractive(p, run, REPORT ? p.rows.filter((r) => r.frame && ['RH', 'RV'].includes(r.set) && r.kind !== 'locked').map((r) => r.probe) : DETAIL_TEXT, { only })
      if (!fixture) continue
      const q = await open(STORY.fixture, { ...run, label: `邊界夾具(互動)${run.theme}/${run.size}`, css, dom })
      if (!q) continue
      await judgeInteractive(q, run, FIXTURE_TEXT, { only })
      for (const [set, probe] of [['ONE', 'ONE:備註'], ['S1', 'S1:標題']]) {
        await open(STORY.fixture, { ...run, label: `邊界夾具(不翻轉)${run.theme}/${run.size}`, css, dom })
        await judgeNoFlip(run, set, probe, { only, after })
      }
    }
  },
  // 淺 / 深各開一次:位置與主題無關,只在淺色量(G1-V);標籤色兩個主題都量(G3-V 單獨)
  async view({ dom = null, css = null, themes = ['light', 'dark'] } = {}) {
    for (const theme of themes) {
      judgeView(await open(STORY.view, { theme, label: `純顯示齊標籤驗證 ${theme}`, dom, css, waitFor: VIEW_READY, probe: VIEW_PROBE, probeArg: null }), { theme, geometry: theme === 'light' })
    }
  },
  async sweep() {
    if (!SWEEP.length) { instrumentFails.push({ cell: 'InlineEdit 範例', detail: 'index 裡找不到 InlineEdit 的 story' }); return }
    let measured = 0, lockScopes = 0
    for (const id of SWEEP) {
      const rows = await open(id, { label: id, waitFor: () => (document.querySelector('#storybook-root')?.childElementCount ?? 0) > 0, probe: SWEEP_PROBE, probeArg: null })
      if (!rows) continue
      // G11 (a):InlineEdit 各範例裡有就地編輯的範圍(沒有範圍的範例 = 不在 Field 裡,不算區塊)
      lockScopes += await judgeLockScan(id.replace(/^design-system-components-/, ''), { requireScope: false })
      for (const [i, r] of rows.entries()) {
        measured++
        const name = `${id.replace(/^design-system-components-/, '')}#${r.label?.text ?? i}`
        if (r.orientation && r.valueLeft != null) check(`G1-S:${name}`, near(r.valueLeft, r.line), `值左緣 − 值線(${r.orientation === 'horizontal' ? '框內字線' : '標籤左緣'})= ${f2(r.valueLeft - r.line)}`)
        if (r.bleeds) check(`CONT-S:${name}`, r.frame.left >= r.cont.left - 0.5 && r.frame.right <= r.cont.right + 0.5, `框 ${f2(r.frame.left)}–${f2(r.frame.right)} vs 容器(${r.cont.tag})內緣 ${f2(r.cont.left)}–${f2(r.cont.right)}`)
      }
    }
    if (!measured) instrumentFails.push({ cell: 'InlineEdit 範例', detail: `${SWEEP.length} 則都沒量到就地編輯外框` })
    if (!lockScopes) instrumentFails.push({ cell: 'G11 InlineEdit 範例', detail: `${SWEEP.length} 則都沒有有就地編輯的範圍(停用 / 直接 view 等於沒掃)` })
  },
  async table({ css = null, dom = null, runs = [{ theme: 'light' }, { theme: 'dark' }], edit = true, filter = true } = {}) {
    for (const run of runs) {
      for (const story of TABLE_STORIES) {
        if (run.theme !== 'light' && story.lightOnly) continue
        const p = await open(story.id(), { theme: run.theme, args: story.args ?? null, label: `G7 ${story.key} ${run.theme}`, css, dom, waitFor: TABLE_READY, probe: TABLE_PROBE, probeArg: null })
        if (!p) continue
        const byCol = judgeTableStatic(p, story, run)
        if (!edit || run.theme !== 'light' || !story.edit) continue
        for (const column of story.edit) {
          const s = byCol.get(column)
          if (!s) continue
          const m = await tableEdit(column, `${story.key} ${run.theme}`)
          if (!m) continue
          const want = s.alignRight ? p.px : s.header
          const got = s.alignRight ? m.right : m.left, was = s.alignRight ? s.right : s.left
          check(`G7:編輯:${story.key}:${column}`, near(got, want) && near(got, was),
            `${run.theme} 編輯中${s.alignRight ? '右緣留白' : '第一個看得見的東西離格子左緣'} ${f2(got)}(${s.alignRight ? '--table-cell-px' : '表頭字'} ${f2(want)};靜止時 ${f2(was)})`)
          if (REPORT) report.push({ g7: true, run: run.theme, story: story.key, column, state: '編輯中', got, want })
        }
      }
      if (!filter) continue
      const rows = await open(STORY.dtFilter, { theme: run.theme, label: `G7 篩選面板 ${run.theme}`, css, dom, waitFor: () => document.querySelectorAll('[data-panel-conjunction]').length >= 3, probe: FILTER_PROBE, probeArg: null })
      if (rows) judgeFilter(rows, run.theme)
    }
  },
}

// ── G7:DataTable 內容線 ─────────────────────────────────────────────────────
// 夾具:「就地編輯」13 種型別(SKU 唯讀、Available 開關不進編輯);「自動行高 × 就地編輯」的備註欄 = 多行輸入(Textarea 無框款);
// 「元件檢閱器」sm / lg(只有靜止)。edit = 要逐欄進編輯的欄(欄標題);少一欄 / 點了不進編輯 = 儀器失效
const TABLE_STORIES = [
  { key: 'inline-edit', id: () => STORY.dtEdit, edit: ['Product', 'Qty', 'Category', 'Stock', 'Tags', 'Owner', 'Reviewers', 'Supplier', 'Price', 'Release', 'Reminder'], columns: 13 },
  { key: 'auto-height', id: () => STORY.dtAuto, edit: ['Product', 'Category', 'Note (wrap text)', 'Price'], columns: 5 },
  { key: 'inspector-sm', id: () => STORY.dtInspector, args: 'size:sm;inlineEdit:!true', lightOnly: true, columns: 6 },
  { key: 'inspector-lg', id: () => STORY.dtInspector, args: 'size:lg;inlineEdit:!true', lightOnly: true, columns: 6 },
]
const TABLE_READY = () => Boolean(document.querySelector('[role="row"][data-row-index="0"] :is([role="cell"], [role="gridcell"])'))
/**
 * 頁面端:第一列每一格(釘選欄在別的面板,用水平中心跟表頭配對)的內容左右緣,相對格子 border box。
 * arg = null → { px, rows };arg = { column, scroll } → 那一欄一格(scroll 時先捲進畫面,另回格子中心與有沒有鉛筆)
 */
const TABLE_PROBE = (arg) => {
  const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c)
  // 一路到格子都看得見(visibility / opacity / 讀屏專用的 clip 都算看不見)
  const shown = (el, stop) => {
    for (let q = el; q && q.nodeType === 1; q = q.parentElement) {
      const cs = getComputedStyle(q)
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0 || (cs.clip && cs.clip !== 'auto') || (cs.clipPath && cs.clipPath !== 'none')) return false
      if (q === stop) break
    }
    return true
  }
  const canvas = document.createElement('canvas').getContext('2d')
  // 第一個 / 最後一個看得見的東西:字 = DOM 文字範圍;輸入框 = 內容盒 + 量出來的字寬(靠右的貼內容盒右緣);
  // 元素 = 圖、svg、有底色、有看得見的框的盒子。欄位自己的框(帶 data-field-mode 的外殼)不算 —— 那是格子的框,不是內容
  const edges = (cell) => {
    const cr = cell.getBoundingClientRect(); const rects = []
    const w = document.createTreeWalker(cell, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 3) {
        if (!n.textContent.trim() || !shown(n.parentElement, cell)) continue
        const r = document.createRange(); r.selectNodeContents(n)
        for (const rr of r.getClientRects()) if (rr.width > 1 && rr.height > 1) rects.push({ left: rr.left, right: rr.right })
        continue
      }
      if (n === cell || !shown(n, cell)) continue
      const cs = getComputedStyle(n), b = n.getBoundingClientRect()
      if ((n.tagName === 'INPUT' && n.type !== 'checkbox' && n.type !== 'hidden') || n.tagName === 'TEXTAREA') {
        if (!n.value || b.width <= 2 || b.height <= 2) continue
        const cl = b.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), crr = b.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)
        canvas.font = cs.font
        const tw = Math.min(canvas.measureText(n.value.split('\n')[0]).width, crr - cl)
        rects.push(/right|end/.test(cs.textAlign) ? { left: crr - tw, right: crr } : { left: cl, right: cl + tw })
        continue
      }
      const frame = n.hasAttribute('data-field-mode')
      const painted = n.tagName === 'svg' || n.tagName === 'IMG' || !clear(cs.backgroundColor)
        || (!frame && ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && !clear(cs[`border${k}Color`])))
      if (painted && b.width > 1 && b.height > 1) rects.push({ left: b.left, right: b.right })
    }
    if (!rects.length) return { left: null, right: null }
    return { left: Math.min(...rects.map((r) => r.left)) - cr.left, right: cr.right - Math.max(...rects.map((r) => r.right)) }
  }
  const name = (h) => { const t = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); for (let n = t.nextNode(); n; n = t.nextNode()) if (n.textContent.trim() && shown(n.parentElement, h)) return n.textContent.trim(); return null }
  const headers = [...document.querySelectorAll('[role="columnheader"]')]
  const cells = [...new Set([...document.querySelectorAll('[role="row"][data-row-index="0"]')].flatMap((r) => [...r.querySelectorAll('[role="cell"], [role="gridcell"]')]))]
  const headerOf = (c) => { const r = c.getBoundingClientRect(), x = (r.left + r.right) / 2; return headers.find((h) => { const hr = h.getBoundingClientRect(); return hr.left <= x && x <= hr.right }) }
  const row = (c) => {
    const h = headerOf(c), e = edges(c)
    return { column: h ? name(h) : null, alignRight: /end|right/.test(getComputedStyle(c).justifyContent), header: h ? edges(h).left : null, left: e.left, right: e.right,
      editing: Boolean(c.querySelector('[data-field-mode="edit"], textarea')) }
  }
  if (arg?.column) {
    const c = cells.find((x) => { const h = headerOf(x); return h && name(h) === arg.column })
    if (!c) return null
    if (arg.scroll) c.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const r = c.getBoundingClientRect(), pb = c.querySelector('button[aria-label="編輯連結"]')?.getBoundingClientRect()
    return { ...row(c), box: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, pencil: pb ? { x: pb.left + pb.width / 2, y: pb.top + pb.height / 2 } : null }
  }
  const tmp = document.createElement('div'); tmp.style.cssText = 'position:absolute;visibility:hidden;width:var(--table-cell-px)'
  ;(document.querySelector('[data-data-table-outer]') ?? document.body).appendChild(tmp)
  const px = tmp.getBoundingClientRect().width; tmp.remove()
  return { px, rows: cells.map(row) }
}
function judgeTableStatic(p, story, run) {
  const byCol = new Map()
  if (p.rows.length !== story.columns) instrumentFails.push({ cell: `G7 ${story.key}`, detail: `${run.theme} 第一列量到 ${p.rows.length} 格(應 ${story.columns})` })
  for (const r of p.rows) {
    if (!r.column || r.header == null || r.left == null) { instrumentFails.push({ cell: `G7 ${story.key}:${r.column}`, detail: `${run.theme} 表頭或格裡沒有看得見的東西` }); continue }
    byCol.set(r.column, r)
    check(`G7:表頭:${story.key}:${r.column}`, near(r.header, p.px), `${run.theme} 表頭字離格子左緣 ${f2(r.header)}(--table-cell-px ${f2(p.px)})`)
    const got = r.alignRight ? r.right : r.left, want = r.alignRight ? p.px : r.header
    check(`G7:靜止:${story.key}:${r.column}`, near(got, want), `${run.theme} 靜止${r.alignRight ? '右緣留白' : '第一個看得見的東西離格子左緣'} ${f2(got)}(${r.alignRight ? '--table-cell-px' : '表頭字'} ${f2(want)})`)
    if (REPORT) report.push({ g7: true, run: run.theme, story: story.key, column: r.column, state: '一般', got, want })
  }
  for (const c of story.edit ?? []) if (!byCol.has(c)) instrumentFails.push({ cell: `G7 ${story.key}:${c}`, detail: `${run.theme} 找不到要進編輯的這一欄` })
  return byCol
}
/** 進編輯(網址欄按格裡的鉛筆,其他欄點格子裡內容以外的地方)→ 量 → Esc 退出;進不去 = 儀器失效 */
async function tableEdit(column, tag) {
  const at = await page.evaluate(TABLE_PROBE, { column, scroll: true })
  if (!at) { instrumentFails.push({ cell: `G7 編輯:${column}`, detail: `${tag} 找不到這一欄` }); return null }
  const midY = (at.box.top + at.box.bottom) / 2
  if (at.pencil) {
    // 網址欄:格裡鉛筆以外是連結(點了會開連結),編輯入口是滑過才出現的鉛筆 —— 先把指標移進格子讓它出現,再按。
    // 滑過才出現的後綴沒出現時寬 0(BL-221,row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」):
    // 出現前量到的是收起的那一點,出現後鉛筆長回內容寬、位置變了 → 出現後重量一次再按(沿用出現前的值會點到連結或空處)。
    // 讓它出現的那一步滑格子左內距那一點,不滑收起的鉛筆點:收起的鉛筆被裁在寬 0 的外殼裡、版面上疊在格右緣外側
    // (合回點 6 實量:格 1203–1383、收起的鉛筆 1379–1403,中點 1391 落在隔壁格 → 這一格沒被滑過、鉛筆不出現、按空 —— ds160 一側的建置同樣如此;
    // 同 data-table-link-cell-invariant.mjs linkCellGeo 的做法)
    await page.mouse.move(at.box.left + 4, midY); await settle()
    const shown = (await page.evaluate(TABLE_PROBE, { column }))?.pencil
    if (!shown) { instrumentFails.push({ cell: `G7 編輯:${column}`, detail: `${tag} 滑進格子後量不到鉛筆` }); await parkPointer(page); return null }
    await page.mouse.move(shown.x, shown.y); await settle()
    await page.mouse.click(shown.x, shown.y)
  } else {
    // 點格子內距那一條(靠右的欄點左邊、其他點右邊):不點在字 / 頭像 / Tag 上
    await page.mouse.click(at.alignRight ? at.box.left + 4 : at.box.right - 4, midY)
  }
  let m = null
  for (const end = Date.now() + 10_000; ;) { m = await page.evaluate(TABLE_PROBE, { column }); if (m?.editing || Date.now() > end) break; await page.waitForTimeout(50) } // 固定等待:輪詢間隔,等的是「進了編輯」
  if (!m?.editing) { instrumentFails.push({ cell: `G7 編輯:${column}`, detail: `${tag} 點了沒進編輯` }); await parkPointer(page); return null }
  await settle()
  m = await page.evaluate(TABLE_PROBE, { column })
  // Esc 一次少一層(選單 / 日曆開著時第一下只關它)
  let out = false
  for (let i = 0; i < 3 && !out; i++) {
    await page.keyboard.press('Escape')
    for (const end = Date.now() + 3_000; !out && Date.now() < end;) { await page.waitForTimeout(50); out = !(await page.evaluate(TABLE_PROBE, { column }))?.editing } // 固定等待:輪詢間隔,等的是「離開編輯」
  }
  await parkPointer(page)
  if (!out) { instrumentFails.push({ cell: `G7 編輯:${column}`, detail: `${tag} 按 Esc 三下沒回到靜止` }); return null }
  return m
}
/** 篩選面板第一欄:每一格(Where / And/Or 下拉 / 唯讀 And / Or)字的左緣離那一格左緣多遠 */
const FILTER_PROBE = () => [...document.querySelectorAll('[data-panel-conjunction]')].map((b) => {
  const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT)
  let left = null
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); left = r.getBoundingClientRect().left; break }
  return { kind: b.querySelector('[data-field-mode]') ? 'select' : 'label', text: b.textContent.trim(), offset: left == null ? null : left - b.getBoundingClientRect().left }
})
function judgeFilter(rows, theme) {
  const sel = rows.filter((r) => r.kind === 'select' && r.offset != null), lab = rows.filter((r) => r.kind === 'label' && r.offset != null)
  if (!sel.length || !lab.length) { instrumentFails.push({ cell: 'G7 篩選面板', detail: `${theme} 第一欄量到下拉 ${sel.length} 格、文字標籤 ${lab.length} 格(各要 ≥ 1)` }); return }
  const ref = sel[0].offset
  check('G7:篩選面板字線', [...sel, ...lab].every((r) => near(r.offset, ref)),
    `${theme} 文字標籤(${[...new Set(lab.map((r) => r.text))].join(' / ')})字離欄左緣 ${[...new Set(lab.map((r) => f2(r.offset)))].join(' / ')} vs And/Or 下拉框內的字 ${[...new Set(sel.map((r) => f2(r.offset)))].join(' / ')}`)
}

// ── G10:DataTable 格裡的說明行 = caption 12px + fg-secondary(2026-12-04)──────────────────────────
// DataTableCellContent 的兩行字(data-table.tsx 掛 data-table-cell-text 在兩行字的外層,第二個子元素 = 說明行)。字色出自 user「cell內的說明文字的顏色
// 有符合 ssot 嗎？…應該都是 secondary」;字級出自 user 看過 14px 前後對照圖後的「只改顏色，字維持 12px」(data-table.spec.md「十一之一」:不套
// item-anatomy 閱讀模式的 14px;0.1.0-beta.162 BL-409 起兩行字由 ItemContent 快速找畫,名字 ↔ 說明 2px、兩行字的列 +2px)。每一格量瀏覽器算好的值,期望值在那一格自己的位置解(主題套在哪一層都跟得上):
// 字色 = --fg-secondary;字級 = text-caption 那一級(字級 = --font-caption-size、行高 = text-caption 算出來的行高 —— 行高跟著變,列高就變)。
// 儀器:--fg-secondary 與 --fg-muted 解出來不同色、caption 與 body 字級不同(否則「改回 muted / 改成 14」量不出來);text-caption 探針的字級
// = --font-caption-size(探針放在兩行字的外層、它的字級是第一行的 body,class 沒載入時探針跟著外層 = 量不到期望值,不讀成通過);一格都沒量到 = 儀器失效。
const firstLineFlags = (size) => `&tblcfg=${encodeURIComponent(JSON.stringify({ size, hug: true, cols: ['f_person', 'f_person1'], rows: 'single', rowCount: 3 }))}`
const CELL_TEXT_STORIES = [
  { key: 'members', id: () => STORY.dtMembers },
  { key: 'custom-cells', id: () => STORY.dtCustomCells },
  { key: 'import-preview', id: () => STORY.dtImport },
  { key: 'thumbnails', id: () => STORY.dtThumbs },
  ...['sm', 'md', 'lg'].map((size) => ({ key: `fixture-${size}`, id: () => STORY.dtFirstLine, flags: firstLineFlags(size), lightOnly: true })),
]
const CELL_TEXT_READY = () => Boolean(document.querySelector('[data-table-cell-text] > :nth-child(2)'))
const CELL_TEXT_PROBE = () => {
  // 在兩行字的外層放一個看不見的探針,讀它算好的值(期望值在那一格自己的主題 / 尺寸下解;探針排在說明行後面,注入 :nth-child(2) 的對照組碰不到它)
  const probeIn = (host, css, read, className = '') => {
    const t = document.createElement('span'); t.className = className; t.style.cssText = `position:absolute;visibility:hidden;display:block;${css}`
    host.appendChild(t); const v = read(t); t.remove(); return v
  }
  const font = (t) => { const c = getComputedStyle(t); return { size: c.fontSize, lineHeight: c.lineHeight } }
  return [...document.querySelectorAll('[data-table-cell-text]')].filter((el) => el.children.length >= 2).map((el) => {
    const desc = el.children[1]
    const cs = getComputedStyle(desc)
    const row = el.closest('[role="row"]'); const cell = el.closest('[data-column-id]')
    return {
      where: `r${row?.getAttribute('data-row-index') ?? '?'} ${cell?.getAttribute('data-column-id') ?? '?'}`,
      // 名字 ↔ 說明(BL-409):說明行頂 − 名字行底;期望值 = 頁面上解出來的 --item-gap-label-desc-scanning(item-anatomy「兩種閱讀模式」快速找)
      gap: Math.round((desc.getBoundingClientRect().top - el.children[0].getBoundingClientRect().bottom) * 100) / 100,
      wantGap: probeIn(el, 'height:var(--item-gap-label-desc-scanning)', (t) => t.getBoundingClientRect().height),
      color: cs.color, wantColor: probeIn(el, 'color:var(--fg-secondary)', (t) => getComputedStyle(t).color), mutedColor: probeIn(el, 'color:var(--fg-muted)', (t) => getComputedStyle(t).color),
      font: { size: cs.fontSize, lineHeight: cs.lineHeight }, want: probeIn(el, '', font, 'text-caption'),
      captionSize: probeIn(el, 'font-size:var(--font-caption-size)', (t) => getComputedStyle(t).fontSize), bodySize: probeIn(el, 'font-size:var(--font-body-size)', (t) => getComputedStyle(t).fontSize),
    }
  })
}
function judgeCellText(rows, story, theme) {
  if (!rows?.length) { instrumentFails.push({ cell: `G10 ${story.key}`, detail: `${theme} 一格說明行都沒量到` }); return }
  const blind = rows.filter((r) => r.wantColor === r.mutedColor || r.captionSize === r.bodySize || r.want.size !== r.captionSize)
  if (blind.length) instrumentFails.push({ cell: `G10 ${story.key}`, detail: `${theme} --fg-secondary 與 --fg-muted(或 caption 與 body 字級)解出來相同、或 text-caption 探針字級 ≠ --font-caption-size(class 沒載入),量不出改回 muted / 改成 14:${blind.map((r) => `${r.where}(探針 ${r.want.size} / caption ${r.captionSize} / body ${r.bodySize})`).join(' / ')}` })
  const bad = (pred) => rows.filter((r) => !pred(r)).map((r) => r.where)
  const color = bad((r) => r.color === r.wantColor), font = bad((r) => r.font.size === r.want.size && r.font.lineHeight === r.want.lineHeight)
  const first = rows[0]
  const at = (w) => rows.find((r) => r.where === w)
  check(`G10:色:${story.key}`, color.length === 0, `${theme} ${rows.length} 格說明行字色 = --fg-secondary ${first.wantColor}${color.length ? `;不符:${color.map((w) => `${w}(${at(w).color})`).join(' / ')}` : ''}`)
  check(`G10:字級:${story.key}`, font.length === 0, `${theme} 說明行字級 = text-caption ${first.want.size} / 行高 ${first.want.lineHeight}${font.length ? `;不符:${font.map((w) => `${w}(${at(w).font.size} / ${at(w).font.lineHeight})`).join(' / ')}` : ''}`)
  // 名字 ↔ 說明(BL-409,2026-12-10):= --item-gap-label-desc-scanning ±0.5。token 解出來 ≤ 0 = 量不出「改回 0px」→ 儀器失效
  const gapBlind = rows.filter((r) => !(r.wantGap > 0.5))
  if (gapBlind.length) instrumentFails.push({ cell: `G10 ${story.key}`, detail: `${theme} --item-gap-label-desc-scanning 解出來 ≤ 0.5px,量不出名字與說明之間改回 0:${gapBlind.map((r) => `${r.where}(${r.wantGap})`).join(' / ')}` })
  const gap = bad((r) => Math.abs(r.gap - r.wantGap) <= 0.5)
  check(`G10:間距:${story.key}`, gap.length === 0, `${theme} 名字 ↔ 說明 = --item-gap-label-desc-scanning ${first.wantGap}px${gap.length ? `;不符:${gap.map((w) => `${w}(${at(w).gap})`).join(' / ')}` : ''}`)
}
BLOCKS.cellText = async ({ css = null, themes = ['light', 'dark'] } = {}) => {
  for (const theme of themes) for (const story of CELL_TEXT_STORIES) {
    if (theme !== 'light' && story.lightOnly) continue
    const rows = await open(story.id(), { theme, label: `G10 ${story.key} ${theme}`, css, flags: story.flags ?? '', waitFor: CELL_TEXT_READY, probe: CELL_TEXT_PROBE, probeArg: null })
    if (rows) judgeCellText(rows, story, theme)
  }
}

// ── 對照組 ──────────────────────────────────────────────────────────────────
const ONE_RUN = [{ theme: 'light', size: 'unset' }]
const MUTANTS = [
  { name: '標籤欄拿掉全組等寬(每列照自己的標籤)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:等寬:AU', 'G12:等寬:AF'], greenToo: ['G12:給了寬:RH', 'G12:給了寬:FH'],
    css: ':is([data-reading-set="AU"], [data-reading-set="AF"]) [data-field-orientation="horizontal"] { display: grid !important; grid-template-columns: auto minmax(0, 1fr) !important; }' },
  { name: '標籤欄比最長的標籤窄(字蓋到值上)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:最長:AU', 'G12:不截短:AF'], greenToo: ['G12:等寬:AU', 'G12:等寬:AF'],
    css: ':is([data-reading-set="AU"], [data-reading-set="AF"]) [data-field-orientation="horizontal"] { display: grid !important; grid-template-columns: 30px minmax(0, 1fr) !important; } [data-reading-set="AF"] [data-field-slot="label"] { white-space: nowrap; }' },
  { name: '組裡的按鈕撐成整組寬(self-* 沒補)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:self-start', 'G12:其他東西:self-end'], greenToo: ['G12:其他東西:沒寫', 'G12:其他東西:self-start:標籤欄'],
    css: '[data-probe-group] > .self-start, [data-probe-group] > .self-end { width: 100% !important; }' },
  { name: '組裡有 mt-auto / flex-1 也合成兩欄(推不到底、撐不高)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:mt-auto', 'G12:其他東西:flex-1'], greenToo: ['G12:其他東西:self-start'],
    css: '[data-probe-group]:has(> :is(.mt-auto, .flex-1)) { display: grid !important; align-content: start !important; } [data-probe-group]:has(> :is(.mt-auto, .flex-1)) > * { grid-column: 1 / -1 !important; }' },
  { name: '組的 justify-around / justify-evenly 沒補', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:組寫justify-around', 'G12:其他東西:組寫justify-evenly'], greenToo: ['G12:其他東西:組寫justify-between'],
    css: '[data-probe-group]:is(.justify-around, .justify-evenly) { align-content: start !important; }' },
  { name: '絕對定位的以欄線為準(差一個內距)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:組有內距的absolute'], greenToo: ['G12:其他東西:self-end'],
    css: '[data-probe-group] > .absolute { grid-column: 1 / -1 !important; }' },
  { name: '只管上下的絕對定位也以組的外框為準', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:組有內距的absolute只管上下'], greenToo: ['G12:其他東西:組有內距的absolute'],
    css: '[data-probe-group] > .inset-y-0 { grid-column: auto !important; }' },
  { name: '組自己寫 flex / block 時列上的 subgrid 還在(標籤、控件各佔一半)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:列:組寫flex flex-col', 'G12:列:組寫md:flex', 'G12:列:組寫block', 'G12:列:組的style寫flex'], greenToo: ['G12:列:列寫max-w-[200px]', 'G12:列:包一層contents'],
    css: '[data-probe-rows]:is([class*="flex"], .block, [style*="flex"]) > [data-field-label-auto] { grid-template-columns: subgrid !important; }' },
  { name: '自己寫了寬的列照樣接 subgrid(寬失效)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:列:列寫max-w-[200px]', 'G12:列:列寫w-1/2', 'G12:列:列寫size-64', 'G12:列:列寫self-start', 'G12:列:列寫mx-auto', 'G12:列:列寫ml-auto'], greenToo: ['G12:列:列寫w-full', 'G12:列:包一層contents'],
    css: '[data-probe-rows] > :is(.self-start, .mx-auto, .ml-auto, .size-64, [class*="max-w-"], [class*="w-1/2"]) { grid-template-columns: subgrid !important; }' },
  { name: '組寫 flex-col-reverse 也合成兩欄(沒有顛倒)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:列:組寫flex-col-reverse'], greenToo: ['G12:列:列寫w-full'],
    css: '[data-probe-rows].flex-col-reverse { display: grid !important; grid-template-columns: auto minmax(0, 1fr) !important; } [data-probe-rows].flex-col-reverse > * { grid-column: 1 / -1 !important; }' },
  { name: 'style 只寫 min-width 也當成自己寫了寬(標籤不對齊)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:列:列的style寫minWidth'], greenToo: ['G12:列:列寫w-full'],
    css: '[data-probe-rows] > [style*="min-width"] { grid-template-columns: auto minmax(0, 1fr) !important; }' },
  { name: 'contents 裡的列沒有橫跨兩欄(擠成並排)', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:列:包一層contents', 'G12:列:包一層style的contents'], greenToo: ['G12:列:列寫w-full'],
    css: '[data-probe-rows] > :is(.contents, [style*="contents"]) > * { grid-column: auto !important; }' },
  { name: 'grow-2 / flex-[2] / basis-40 / h-full 不算吃剩下的高', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:grow-2', 'G12:其他東西:flex-2', 'G12:其他東西:flex-[2]', 'G12:其他東西:basis-40', 'G12:其他東西:h-full', 'G12:其他東西:h-1/2', 'G12:其他東西:m-auto'], greenToo: ['G12:其他東西:flex-1'],
    css: ':is([data-probe-group]:has(> :is(.grow-2, .flex-2, .basis-40, .h-full, .m-auto)), [data-probe-group]:has(> [class="flex-[2]"], > [class="h-1/2"])) { display: grid !important; align-content: start !important; } [data-probe-group]:has(> :is(.grow-2, .flex-2, .basis-40, .h-full, .m-auto), > [class="flex-[2]"], > [class="h-1/2"]) > * { grid-column: 1 / -1 !important; }' },
  { name: '旁邊有按鈕就不共用標籤欄', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:其他東西:self-start:標籤欄'], greenToo: ['G12:其他東西:self-start', 'G12:等寬:AF'],
    css: '[data-probe-group] { display: flex !important; flex-direction: column !important; } [data-probe-group] > [data-field-label-auto] { grid-template-columns: auto minmax(0, 1fr) !important; }' },
  { name: '標籤改成放不下就截短', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:不截短:AU'], greenToo: ['G12:等寬:AU'],
    css: '[data-reading-set] [data-field-slot="label"] { display: block !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }' },
  { name: '給了 labelWidth 的組也改成自動寬', block: 'statics', only: ['G12'], runs: ONE_RUN, expect: ['G12:給了寬:RH', 'G12:給了寬:FH'], greenToo: ['G12:等寬:AF'],
    css: ':is([data-reading-set="RH"], [data-reading-set="FH"]) [data-field-orientation="horizontal"] { grid-template-columns: 90px minmax(0, 1fr) !important; }' },
  { name: '某一列的字推 4px(只有那一列紅)', block: 'statics', only: ['G1'], runs: ONE_RUN, expect: ['G1:RH:摘要'], onlyRed: ['G1:RH:摘要'],
    css: '[data-probe="RH:摘要"] [data-editing="false"] > :not(button) { padding-left: calc(var(--field-px) + 4px) !important; }' },
  { name: '垂直外伸改回 12(只抵內距、漏了框)', block: 'statics', only: ['G1'], runs: ONE_RUN, expect: ['G1:RV:地點', 'G1:RV:類別', 'G1:S1:標題'],
    css: '[data-field-orientation="vertical"] [data-editing] { margin-left: calc(-1 * var(--field-px)) !important; margin-right: calc(-1 * var(--field-px)) !important; width: calc(100% + 2 * var(--field-px)) !important; }' },
  // 兩顆變數設在讀者身上(field.css),所以破法也注入在讀者身上;注入在範圍元素上會被讀者自己的宣告蓋掉、等於沒破
  { name: '沒有框的值不內縮', block: 'statics', only: ['G1'], runs: ONE_RUN, expect: ['G1:RH:需要設計審查', 'G1:RH:已通知客服', 'G1:ONE:公開'],
    css: '[data-field-frameless-value] { --scope-value-inset: 0px !important; }' },
  { name: '拿掉標籤判斷(閱讀標籤留在 foreground)', block: 'statics', only: ['G3'], runs: ONE_RUN, expect: ['G3:RH:摘要', 'G3:RV:地點', 'G3:WRAP:備註'],
    css: '[data-field-slot="label"] { --scope-label-color: var(--foreground) !important; }' },
  { name: '判斷過寬(一般表單也當閱讀情境)', block: 'statics', only: ['G4'], runs: ONE_RUN, expect: ['G4:色:FH:專案名稱', 'G4:位置:FH:公開', 'G4:色:FV:專案名稱'],
    css: '[data-field-scope] [data-field-slot="label"] { --scope-label-color: var(--fg-secondary) !important; } [data-field-scope] [data-field-frameless-value] { --scope-value-inset: var(--field-bleed) !important; }' },
  // 2026-11-25 規格核對抓到的寫法:標籤色在範圍元素上就先代換成顏色,再原樣傳下去 —— 套了另一層主題的列拿到範圍那一層的顏色。
  // 沒套層的列照綠(證明紅的是主題套層,不是整個判斷壞掉)
  { name: '標籤色在範圍元素上先算好(主題套層跟不上)', block: 'themeNest', runs: ONE_RUN,
    expect: ['G4:色:主題套層:FH:專案名稱', 'G4:色:主題套層:FV:專案名稱', 'G3:主題套層:ONE:備註', 'G3:主題套層:ONE:公開'], greenToo: ['G4:色:FV:接收通知', 'G3:ONE:置頂'],
    css: '[data-field-scope] { --rc-scope-pre: var(--foreground); } [data-field-scope]:has([data-field-reading]) { --rc-scope-pre: var(--fg-secondary); } [data-field-slot="label"] { --scope-label-color: var(--rc-scope-pre) !important; }' },
  { name: '編輯中跳字(輸入框內距多 4px)', block: 'interactive', only: ['G1'], runs: ONE_RUN, expect: ['G1:編輯:RH:摘要', 'G1:編輯:RV:地點'],
    css: '[data-editing="true"] input { padding-left: calc(var(--field-px) + 4px) !important; }' },
  { name: '水平的框往左多伸 1px(壓進標籤欄距)', block: 'interactive', only: ['G2'], runs: ONE_RUN, expect: ['G2:滑過:RH:摘要', 'G2:編輯:RH:摘要'],
    css: '[data-field-orientation="horizontal"] [data-editing] { margin-left: -1px !important; }' },
  { name: '容器內距 12(框出界)', block: 'statics', only: ['CONT'], runs: ONE_RUN, expect: ['CONT:RV:地點', 'CONT:S1:標題'],
    css: '[data-reading-set] { padding-left: 12px !important; padding-right: 12px !important; }' },
  { name: '記號只掛靜止外框(編輯容器沒有記號)', block: 'interactive', only: ['G5'], runs: ONE_RUN, expect: ['G5:ONE', 'G5:S1'],
    after: () => {
      const strip = () => { for (const el of document.querySelectorAll('[data-editing="true"]')) el.removeAttribute('data-field-reading') }
      new MutationObserver(strip).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-editing', 'data-field-reading'] })
    } },
  { name: '同組列高跑掉(開關 / 勾選列退回 md)', block: 'statics', only: ['G6'], runs: ONE_RUN, expect: ['G6:RH', 'G6:RV', 'G6:ONE'],
    css: '[data-kind="switch"] [data-field-slot="control"], [data-kind="checkbox"] [data-field-slot="control"] { min-height: var(--field-height-md) !important; }' },
  { name: '列高晚一個計時器才到(首繪錯一格)', block: 'statics', only: ['G8', 'G6'], runs: ONE_RUN, flags: '&rcLate=1', expect: ['G8:light/unset'], greenToo: ['G6:RH'] },
  { name: '--field-bleed 公式只剩內距', block: 'statics', only: ['G9'], runs: ONE_RUN, expect: ['G9:公式:light/unset'],
    css: ':root, [data-density], [data-ui-size], [data-layout-space] { --field-bleed: var(--field-px) !important; }' },
  { name: '就地編輯框寬 2px(沒讀 --field-border-width)', block: 'statics', only: ['G9'], runs: ONE_RUN, expect: ['G9:框寬:light/unset'],
    css: '[data-editing="false"] { border-width: 2px !important; }' },
  { name: '標題列讓位斷開連結(讀 --field-px)', block: 'statics', only: ['G9'], runs: ONE_RUN, expect: ['G9:標題讓位:light/unset'],
    css: '[data-title-slot-probe] { --surface-title-bleed: var(--field-px) !important; }' },
  { name: '範圍改成最近一層 FieldGroup', block: 'statics', only: ['SC'], runs: ONE_RUN, expect: ['SC:N2'],
    css: '[data-field-group] [data-field-group] [data-field-slot="label"] { --scope-label-color: var(--foreground) !important; } [data-field-group] [data-field-group] [data-field-frameless-value] { --scope-value-inset: 0px !important; }' },
  { name: '純顯示補回左內距 13(C1 甲之前)', block: 'view', expect: ['G1-V:vertical/input', 'G1-V:horizontal/input'],
    dom: () => { for (const el of document.querySelectorAll('[data-view-case="input"] [data-field-slot="control"] > *')) el.style.setProperty('padding-left', '13px', 'important') } },
  // 2026-11-26 純顯示進閱讀情境(只動標籤色):破法注入在標籤自己身上(變數設在讀者身上,同「拿掉標籤判斷」)
  { name: '拿掉不在組裡的純顯示判斷(範圍是自己時 :has() 認不到)', block: 'view', expect: ['G3-V:單獨:light:vertical/input', 'G3-V:單獨:light:horizontal/switch'],
    greenToo: ['G1-V:vertical/input'],
    css: '[data-field-scope][data-field-mode="view"] [data-field-slot="label"] { --scope-label-color: var(--foreground) !important; }' },
  { name: '拿掉組裡的純顯示判斷(組裡只有純顯示時整組回到表單色)', block: 'statics', only: ['G3'], runs: ONE_RUN, expect: ['G3-V:組:VG:客服單號', 'G3-V:組:VG:內部備註'],
    greenToo: ['G3:RH:摘要', 'G3:N2:預估工時'],
    css: '[data-field-group][data-field-scope]:not(:has([data-field-reading])) [data-field-slot="label"] { --scope-label-color: var(--foreground) !important; }' },
  { name: '組裡逐列換色(只有純顯示那幾列變淡,混放的輸入框留在表單色)', block: 'statics', only: ['G3'], runs: ONE_RUN, expect: ['G3-V:組:VG:內部備註'],
    greenToo: ['G3-V:組:VG:客服單號', 'G3-V:組:VG:優先級'],
    css: '[data-field-scope]:not(:has([data-field-reading])) [data-field-orientation]:not([data-field-mode="view"]) > [data-field-slot="label"] { --scope-label-color: var(--foreground) !important; }' },
  { name: '純顯示也內縮開關 / 勾選框(值離開控件欄左緣)', block: 'view', expect: ['G1-V:horizontal/switch', 'G1-V:horizontal/checkbox'], greenToo: ['G1-V:vertical/switch'],
    css: '[data-field-scope][data-field-mode="view"] [data-field-frameless-value] { --scope-value-inset: var(--field-bleed) !important; }' },
  // 2026-11-26 C9 檢視態的按鈕:三種破法各自只讓該紅的格紅
  { name: '檢視態沒有框的按鈕沒收內距(記號沒掛上)', block: 'view',
    expect: ['G1-V:vertical/button-link', 'G1-V:horizontal/button-link', 'G1-V:vertical/button-text', 'G1-V:horizontal/button-text'],
    greenToo: ['G1-V:vertical/button-framed', 'G1-V:horizontal/button-framed', 'G1-V:vertical/input'],
    dom: () => { for (const el of document.querySelectorAll('[data-field-frameless-action]')) el.removeAttribute('data-field-frameless-action') } },
  { name: '檢視態沒有框的按鈕只收左側(右內距留著,命中區比內容寬)', block: 'view',
    expect: ['G1-V:vertical/button-link', 'G1-V:horizontal/button-text'], greenToo: ['G1-V:vertical/button-framed'],
    css: '[data-field-frameless-action] { padding-inline-end: calc(var(--spacing) * 3) !important; }' },
  { name: '判斷過寬:有框的按鈕也被收掉框與內距', block: 'view',
    expect: ['G1-V:vertical/button-framed', 'G1-V:horizontal/button-framed'], greenToo: ['G1-V:vertical/button-link'],
    dom: () => { for (const el of document.querySelectorAll('[data-view-case="button-framed"] [data-field-slot="control"] > button')) el.setAttribute('data-field-frameless-action', '') } },
  // G7:表格兩半各自壞一次 —— 只修了靜止那一半(編輯中的欄位內距回到 --table-cell-px,字在 13)/ 只修了編輯那一半(靜止的左右透明框還在)
  { name: '表格只修 view 一半(格內欄位編輯中的左右內距回到 --table-cell-px)', block: 'table', runs: [{ theme: 'light' }],
    expect: ['G7:編輯:inline-edit:Product', 'G7:編輯:inline-edit:Qty', 'G7:編輯:inline-edit:Release', 'G7:編輯:auto-height:Note (wrap text)'],
    greenToo: ['G7:靜止:inline-edit:Product', 'G7:靜止:inline-edit:Qty', 'G7:篩選面板字線'],
    // 編輯中的內距是 Tailwind 的 `!px-[…]`:帶 !important 又在 @layer utilities 裡,外掛的樣式表就算 !important 也蓋不過(重要宣告是越早的層越強),
    // 所以用行內樣式(元素上的重要宣告勝過所有樣式表)在欄位一出現就寫回 --table-cell-px
    dom: () => {
      const put = () => { for (const el of document.querySelectorAll(':is([role="cell"], [role="gridcell"]) :is([data-field-mode="edit"], textarea)')) { el.style.setProperty('padding-left', 'var(--table-cell-px)', 'important'); el.style.setProperty('padding-right', 'var(--table-cell-px)', 'important') } }
      put(); new MutationObserver(put).observe(document.body, { subtree: true, childList: true })
    } },
  { name: '表格只修 edit 一半(靜止的無框款左右透明框還在)', block: 'table', runs: [{ theme: 'light' }], edit: false, filter: false,
    expect: ['G7:靜止:inline-edit:Product', 'G7:靜止:inline-edit:Qty', 'G7:靜止:inline-edit:Supplier', 'G7:靜止:auto-height:Note (wrap text)'], greenToo: ['G7:靜止:inline-edit:Category'],
    css: ':is([role="cell"], [role="gridcell"]) [data-field-mode="view"] { border-left: var(--field-border-width) solid transparent !important; border-right: var(--field-border-width) solid transparent !important; }' },
  { name: 'Where 標籤左內距回到 --field-px(漏了下拉的框寬)', block: 'table', runs: [{ theme: 'light' }], edit: false,
    expect: ['G7:篩選面板字線'], greenToo: ['G7:靜止:inline-edit:Product'],
    css: '[data-panel-conjunction]:not(:has([data-field-mode])) { padding-left: var(--field-px) !important; }' },
  // G10:格裡的說明行改回修前的 fg-muted / 改成閱讀模式的 14px / 只換行高,各自只讓該紅的那一項紅(格名帶範例,細節指名哪一列哪一欄)
  { name: '格裡的說明行改回 fg-muted', block: 'cellText', expect: ['G10:色:members', 'G10:色:thumbnails', 'G10:色:fixture-lg'], greenToo: ['G10:字級:members', 'G10:字級:thumbnails'],
    css: '[data-table-cell-text] > :nth-child(2) { color: var(--fg-muted) !important; }' },
  { name: '格裡的說明行改成 14px(閱讀模式字級)', block: 'cellText', expect: ['G10:字級:members', 'G10:字級:custom-cells', 'G10:字級:fixture-lg'], greenToo: ['G10:色:members', 'G10:色:custom-cells'],
    css: '[data-table-cell-text] > :nth-child(2) { font-size: var(--font-body-size) !important; }' },
  { name: '格裡的說明行字級不變、行高改成 1.5(列會變高)', block: 'cellText', expect: ['G10:字級:members', 'G10:字級:fixture-sm'], greenToo: ['G10:色:members'],
    css: '[data-table-cell-text] > :nth-child(2) { line-height: 1.5 !important; }' },
  // BL-409(2026-12-10):名字與說明之間改回 0.1.0-beta.162 前手寫那一份的 0px → 只有間距那一項紅(色、字級照綠)
  { name: '格裡的名字與說明間距改回 0', block: 'cellText', expect: ['G10:間距:members', 'G10:間距:custom-cells', 'G10:間距:fixture-lg'], greenToo: ['G10:色:members', 'G10:字級:members'],
    css: '[data-table-cell-text] > :nth-child(2) { margin-top: 0 !important; }' },
  // G11(2026-12-08 BL-355):有就地編輯的區塊裡不能改的值一律 editable={false}。破法照 React 真的會畫出來的 DOM 注入(Switch disabled = 原生 disabled;
  // Field mode="view" = Field 根的 data-field-mode="view"),每個只讓該紅的格紅、另一頁 / 另一列照綠
  { name: '就地編輯的組裡開關停用(Switch disabled)', block: 'statics', only: ['G11'], runs: ONE_RUN, expect: ['G11:停用或直接view:真實情境'], greenToo: ['G11:停用或直接view:邊界夾具'],
    dom: () => { document.querySelector('[data-probe="RH:需要設計審查"] [role="switch"]')?.setAttribute('disabled', '') } },
  { name: '就地編輯的組裡一列改成 Field 層純顯示(直接寫 mode="view")', block: 'statics', only: ['G11'], runs: ONE_RUN, expect: ['G11:停用或直接view:邊界夾具'], greenToo: ['G11:停用或直接view:真實情境'],
    dom: () => { document.querySelector('[data-probe="N2:預估工時"]')?.setAttribute('data-field-mode', 'view') } },
  // 修前(switch.tsx / checkbox.tsx 2026-12-08 前)的樣子:檢視委派的 ✓ / ✗ 也掛「沒有框的值」記號 → 標籤在左時被 Field 再內縮 --field-bleed;標籤在上不內縮照綠
  { name: '鎖定的開關又掛沒有框的值記號(標籤在左時被多內縮一次)', block: 'statics', only: ['G11'], runs: ONE_RUN, expect: ['G11:對齊:LK:同步到客服系統'],
    greenToo: ['G11:對齊:LK:客戶', 'G11:對齊:LKV:已同步到 Google', 'G11:停用或直接view:邊界夾具'],
    dom: () => { for (const el of document.querySelectorAll('[data-field-reading] [role="img"]')) el.setAttribute('data-field-frameless-value', '') } },
  { name: '鎖定的文字值推 4px(只有那一列對不齊)', block: 'statics', only: ['G11'], runs: ONE_RUN, expect: ['G11:對齊:LKV:行事曆'], greenToo: ['G11:對齊:LK:客戶', 'G11:對齊:RV:行事曆'],
    css: '[data-probe="LKV:行事曆"] [data-editing="false"] > * { margin-left: 4px !important; }' },
  { name: 'ⓘ 拿出 Tab 順序(鍵盤到不了說明)', block: 'lockInfo', expect: ['G11:ⓘ:LK:客戶', 'G11:ⓘ:LKV:行事曆'],
    dom: () => { for (const el of document.querySelectorAll('[data-slot="info-tooltip"]')) el.setAttribute('tabindex', '-1') } },
]

if (!SELFTEST) {
  await readTableHeader('light'); await readTableHeader('dark')
  await BLOCKS.statics({})
  await BLOCKS.themeNest({})
  await BLOCKS.interactive(REPORT ? { runs: [{ theme: 'light', size: 'sm' }, { theme: 'light', size: 'md' }, { theme: 'dark', size: 'sm' }, { theme: 'dark', size: 'md' }] } : {})
  await BLOCKS.view({})
  await BLOCKS.sweep()
  await BLOCKS.lockInfo({})
  await BLOCKS.table({})
  await BLOCKS.cellText({})
} else {
  let caught = 0
  for (const m of MUTANTS) {
    const from = results.length, fromFails = instrumentFails.length
    console.log(`── 對照組:${m.name}(預期 ${m.expect.join(' / ')} 紅)`)
    if (m.block === 'view') await BLOCKS.view({ dom: m.dom, css: m.css, themes: ['light'] })
    else if (m.block === 'themeNest') await BLOCKS.themeNest({ css: m.css, runs: m.runs })
    else if (m.block === 'table') await BLOCKS.table({ css: m.css, dom: m.dom, runs: m.runs, edit: m.edit ?? true, filter: m.filter ?? true })
    else if (m.block === 'cellText') await BLOCKS.cellText({ css: m.css, themes: ['light'] })
    else if (m.block === 'lockInfo') await BLOCKS.lockInfo({ css: m.css, dom: m.dom })
    else if (m.block === 'interactive') await BLOCKS.interactive({ css: m.css, only: m.only, runs: m.runs, after: m.after, fixture: m.only.includes('G5') || m.only.includes('G2') })
    else await BLOCKS.statics({ css: m.css, dom: m.dom, only: m.only, runs: m.runs, flags: m.flags ?? '' })
    const mine = results.slice(from)
    const red = new Set(mine.filter((x) => !x.ok).map((x) => x.id))
    const expectRed = m.expect.every((id) => red.has(id))
    const onlyOk = !m.onlyRed || [...red].filter((id) => id.startsWith('G1:')).every((id) => m.onlyRed.includes(id))
    const greenOk = !m.greenToo || m.greenToo.every((id) => mine.some((x) => x.id === id && x.ok))
    const ok = expectRed && onlyOk && greenOk && instrumentFails.length === fromFails
    if (ok) caught++
    console.log(`${ok ? '✓' : '✗'} 對照組「${m.name}」:紅的格 ${[...red].slice(0, 12).join(' / ') || '(無)'}${red.size > 12 ? ` …共 ${red.size}` : ''}${onlyOk ? '' : '(多紅了別的列)'}${greenOk ? '' : '(該綠的格沒綠)'}`)
  }
  await browser.close(); await server.stop()
  const ok = caught === MUTANTS.length && instrumentFails.length === 0
  if (instrumentFails.length) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 格沒量到 —— 紅的不全是對照組造成的`); for (const f of instrumentFails) console.log(`  · ${f.cell}:${f.detail}`) }
  console.log(ok ? `✅ reading-context selftest:靜態 ${STATIC_MUTANTS.length} + 瀏覽器 ${MUTANTS.length} 個對照組全被抓到` : `✗ reading-context selftest:${MUTANTS.length - caught} 個對照組沒讓預期的格紅 —— 量具無效`)
  process.exit(ok ? 0 : 1)
}

await browser.close()
await server.stop()
if (REPORT) {
  console.log('\n── 量測表(px;值線 = 值左緣 − 值線、標籤↔框 = 標籤欄右緣 / 標籤下緣 → 框)──')
  for (const r of report.filter((x) => x.g7)) console.log(`  G7 ${r.run.padEnd(6)} ${r.story.padEnd(13)} ${String(r.column).padEnd(17)} ${r.state.padEnd(4)} ${f2(r.got)}(應 ${f2(r.want)})`)
  for (const r of report.filter((x) => !x.g7)) console.log(`  ${r.run.padEnd(12)} ${r.set} ${String(r.row).padEnd(8)} ${String(r.kind).padEnd(8)} ${r.state.padEnd(4)}${r.valueLine != null ? ` 值線 ${f2(r.valueLine)}` : ''}${r.height != null ? ` 列高 ${f2(r.height)}` : ''}${r.color ? ` 標籤 ${r.color}` : ''}${r.labelToFrame != null ? ` 標籤↔框 ${f2(r.labelToFrame)}` : ''}${r.textJump != null ? ` 進編輯字位移 ${f2(r.textJump)}` : ''}`)
  fs.mkdirSync(path.join(REPO, 'tmp'), { recursive: true })
  fs.writeFileSync(path.join(REPO, 'tmp', 'reading-context-report.json'), JSON.stringify(report, null, 2))
}
const failed = results.filter((x) => !x.ok)
if (instrumentFails.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 格沒量到 —— 不是產品裁決,但這次不能宣稱閱讀情境合規:`)
  for (const f of instrumentFails) console.log(`  · ${f.cell}:${f.detail}`)
}
console.log(failed.length || instrumentFails.length
  ? `✗ reading-context ${failed.length} 格失敗、${instrumentFails.length} 格沒量到(SSOT:field.spec.md「閱讀情境」;G7 = data-table.spec.md「一、Table Size」)`
  : `✅ reading-context PASS(${results.length} 格)`)
process.exit(failed.length || instrumentFails.length ? 1 : 0)
