#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Focus 行為 「**換成唯讀 / 停用外殼,`id` 照帶**(BL-414):有原生輸入或觸發欄位的控件(Input / Textarea / NumberInput / LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker / Checkbox / Switch)三種狀態都剛好一個元素帶同一個 id(自己的 `id` > Field 的),`<FieldLabel>` 的 `for` 與錯誤摘要的 `#id` 連結才不會指空。」 sha:355d8d2f1174
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Focus 行為 「Slider、Rating、選項群組不帶:它們靠 `aria-labelledby` 命名,帶了會搶走同一格裡輸入框的 `for`。閘:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(五)。」 sha:355d8d2f1174
 * @implements packages/design-system/src/components/Field/field.spec.md#FieldContext — 子元件如何讀 Field 狀態 「| `id` | FieldLabel 自動 `htmlFor`、Input 自動 `id` |」 sha:4abf08e0a883
 * @implements-reviewed 2026-12-10: 「FieldContext」表的 orientation 列照實作改寫成兩套(inline 與「block = padding-top 公式」,BL-381 M-26);本檔量的 id ↔ htmlFor 接線那一列沒變,判定不用改
 * @implements-reviewed 2026-12-18: 底下「Control 偏好尺寸」小節的解析順序多「所在區域的預設尺寸」一層(PopoverBody / PopoverFooter 給 sm,由 check-field-cascade-resolve 的 REGION_SIZE_TABLE 守);本檔量的 id ↔ htmlFor 接線那一列沒變,判定不用改
 * @implements-reviewed 2026-12-20: 底下 Control 偏好尺寸 小節的區域清單改成指向 overlay-chrome-sizing.spec.md 沒寫 size 時由區域給 那一段(段內「所在區域(2026-12-18;收了也算明確指定、控件跟著;哪幾種區域、各給哪一檔)住」取代原本點名「`PopoverBody` / `PopoverFooter` 給 sm」)(BL-688;那一段加 HoverCard 內容與標頭兩種區域),解析順序一字未改;本檔量的 id ↔ htmlFor 接線不看尺寸,判定不用改
 * @implements-reviewed 2026-12-20: field.spec.md「FieldContext」段的 registerControlHeight 列與公開值那一段補「要撐滿剩下的高度時呼叫根出口的 `useFieldFillHeight()`」(0.1.0-beta.168 BL-775);本支驗標籤綁定,引用句一字未改,判定不涉撐滿
 * @implements packages/design-system/src/components/Field/field.spec.md#Field 次要 action 的預留位置 「硬約束：**不得增加 label 行高度**（避免 field 被撐高）。」 sha:6ce194c3ad2e
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),field.spec.md#Field 次要 action 的預留位置 規範字沒變,判定不用改;改到的字:「- 形式：超連結樣文字（link-like text），**字級與行高皆同 FieldLabel**（`text-body` 14px、同 label 的 leading）——同字級同行高即天然等高，這是」「不增高」「的機制核心（原記 user 2026-08-05 確認;機制最接近的一句是 user 問句」「其實 label action 字體大小和行高跟label一樣就不會影響label該行高度了？」「(對話紀錄 b1e3fe19 第 15452 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269;」「不增高」「這條要求本身是 user 同日原話」「且該文字不能影響到 field label 那行的高度,避免 field 被稱高」「(第 15266 行)）。」
 * @implements-reviewed 2026-12-12: 段內「useField…」是把 DS 程式碼裡不存在的 hook 名 useField 改成現行寫法(BL-378 L-05),規則沒改,判定不用改
 * @implements-reviewed 2026-12-22: 只改出處標示(BL-057:查無原話的改標 AI 推導、找得到原話的補逐字),field.spec.md#Field 次要 action 的預留位置 規範字沒變,判定不用改;改到的字:「- 狀態：**2026-08-05 記為 user 拍板(查無原話)、0.1.0-beta.158 實作為 `<FieldLabelAction>`**(BL-016)。」
 * @gate-contract
 *   保證: `<Field>` 內的可編輯控件不得自帶 `id` —— 否則 FieldLabel 的 htmlFor 會指向不存在的元素,
 *         標籤與控件的關聯**沉默斷掉**(畫面正常,只有輔助技術壞掉;axe 報 label,critical)。
 *   紅: 控件自帶 id 且同一個 Field 內有 FieldLabel、而 Field 自己沒有 id → 列出檔名行號並 exit 1
 *        (--selftest 以合成片段驗過會紅)。
 *   綠: 沒有這種寫法時綠;id 給 Field 的、沒有 FieldLabel 的、不在 Field 內的三種合法樣本
 *        都不得誤報(--selftest 一併驗)。不是抽籤 —— 純原始碼掃描,同一份 worktree 恆等。
 *   保證(二,2026-11-26 產品 canary 回報 C8 (b)):`<FieldLabel info>` 渲染出的 `<label>` 裡**沒有其他可被標籤的元素**
 *        (button / input / select / textarea / meter / output / progress —— WHATWG HTML「The label element」內容模型)、
 *        label 的文字不含 ⓘ 的說明文字(否則控件經 aria-labelledby / <label for> 算出的讀屏名稱會把說明一起念進去),
 *        且 for / id 仍指向 Field 的 id。量法:esbuild 把 DS 原始碼(Field + Input + Tooltip)打包、renderToStaticMarkup 出 HTML 再比對
 *        —— 測原始碼本身,不需要 build:lib / storybook / 瀏覽器(scripts/lib/ds-source-harness.mjs)。
 *   紅(二): 上述任一條不成立 → 指名哪一條 exit 1;--selftest 把 field.tsx 的 ⓘ 改回住在 <label> 裡(2026-11-26 前的結構)必紅,
 *        現行原始碼必綠;打包不起來 / 渲染不出 label = 儀器失效(exit 2),不讀成通過。
 *   保證(三,2026-12-01 BL-016 `<FieldLabelAction>`;field.spec.md「Field 次要 action 的預留位置」):同一套打包渲染四格(一般 / 停用的 Field /
 *        沒有 FieldLabel / 水平排):次要動作畫在標籤那一格裡、控件之前,不在 <label> 裡、<label> 文字不含它的字、for / id 照舊,
 *        type="button"、aria-describedby 指向欄位標籤,class 帶 text-body 與 whitespace-nowrap、沒有內距 / 固定高 / 最小高(不增高的盒子條件),
 *        Field 停用時跟著停用,沒有 FieldLabel 就不畫。
 *   紅(三): 任一條不成立 → 指名 exit 1;--selftest 五個突變(塞回 <label>、拿掉 nowrap、加上下內距、停用不跟 Field、沒有標籤照畫)
 *        各自必紅在它負責的那一條,現行必綠。
 *   保證(四，field.spec.md「驗證與 aria 屬性」) 控件只連到存在的說明，錯誤與字數各自接線。
 *        與保證(二)共用打包，檢查沒有說明、只剩錯誤、說明和錯誤並存、自訂 id 與計數。多接一個不存在的 id 也要紅。
 *   保證(五，BL-414) 有原生輸入 / 觸發欄位的控件(下面 SHELL_CONTROLS)，三種狀態(可編輯 / 唯讀 / 停用)都剛好一個元素帶 Field 的 id ——
 *        `<label for>`、錯誤摘要的 `#id` 連結換成非編輯外殼後照樣指得到。沒有原生輸入的(Slider、Rating、選項群組)不在內:
 *        它們靠 aria-labelledby 命名，掛 id 反而會搶走同一格裡輸入框的 `for`(滑桿 + 數字框)。
 *   紅(五): 任一格的 `for` 指不到或 id 重複 → 指名控件與狀態 exit 1;--selftest 把非編輯外殼的 id 拿掉必紅。
 *   綠(二 / 三 / 四 / 五): 現行原始碼都 0 條。
 * Field 內的控件不得自帶 `id` —— 否則標籤與控件的關聯會**沉默斷掉**(2026-09-21)
 *
 * 形狀:
 *   <Field>                       ← Field 自己 useId() 產生 id,FieldLabel 的 htmlFor 指向它
 *     <FieldLabel>標題</FieldLabel>
 *     <Input id="my-input" />     ← 控件用自己的 id(`idProp ?? fieldCtx?.id`),覆蓋掉 Field 的
 *   </Field>
 * 結果:label 的 htmlFor 指向一個**不存在的元素**,axe 報 `label`(critical,WCAG 1.3.1 / 4.1.2),
 * 螢幕閱讀器唸不出欄位名稱,點標籤也不會聚焦到輸入框。
 *
 * 關鍵在於它**沒有任何錯誤訊息** —— 畫面完全正常,只有輔助技術壞掉。
 * 全庫掃到 4 處,全都是為了讓測試抓得到元素而給控件一個穩定 id,寫法看起來完全合理。
 *
 * 正解:id 給 `<Field id="...">`,控件透過 fieldCtx 繼承同一個 id,標籤自然對得上。
 *
 * 對照組:`--selftest` 合成兩段(壞的必須抓到、好的不得誤報)。
 *
 * Run: node scripts/gates/static/field-label-binding-invariant.mjs [--selftest] [--root=<樹>]
 *   --root:打包與突變改量這棵原始碼樹(依賴照那棵樹的 node_modules 解析;CI verify-browser-range-latest 量範圍內最新依賴,
 *   scripts/gates/static/ds-range-latest-root.mjs)。原始碼掃描(保證一)照舊掃本 repo。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { InstrumentError, bundleDsHarness, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
/** 打包 / 突變量的原始碼樹(`--root=`;沒給 = 本 repo) */
const SOURCE_ROOT = resolveSourceRoot()
const SELFTEST = process.argv.includes('--selftest')

// ── 保證(二):FieldLabel info 渲染出的 <label> 不含可被標籤的元素 ──
const INFO_TEXT = '開立公司發票才需要填寫;個人發票可以留空'
const LABEL_HARNESS = `
import { renderToStaticMarkup } from 'react-dom/server'
import { Field, FieldLabel, FieldDescription, FieldError, useFieldState } from '@/design-system/components/Field/field'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Input } from '@/design-system/components/Input/input'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
function PublicId() {
  return <span data-public-description={useFieldState()?.descriptionId} />
}
globalThis.__fieldLabelMarkup = renderToStaticMarkup(
  <TooltipProvider><Field id="tax-id"><FieldLabel info=${JSON.stringify(INFO_TEXT)}>統一編號</FieldLabel><Input placeholder="8 碼數字" /></Field></TooltipProvider>
)
globalThis.__fieldReferences = renderToStaticMarkup(<>
  <Field id="plain"><Input /><PublicId /></Field>
  <Field id="bad" invalid><Input /><FieldError>已有同名範本</FieldError></Field>
  <Field id="both" invalid><Input /><FieldDescription>僅供團隊使用</FieldDescription><FieldError>請更名</FieldError></Field>
  <Field id="custom"><Input /><FieldDescription id="help">輸入單號</FieldDescription><PublicId /></Field>
  <span id="external">其他說明</span>
  <Field id="caller"><Input aria-describedby="external" /><FieldDescription>備註</FieldDescription></Field>
  <Field id="only"><Input showCount /></Field>
  <Field id="notes"><Textarea showCount /><FieldDescription>備註</FieldDescription></Field>
</>)
`
const LABELABLE = /<(button|input|select|textarea|meter|output|progress)\b/u

/** 純函式:渲染出的 HTML → 違反了哪幾條(空陣列 = 綠) */
export function labelMarkupProblems(html) {
  const labels = [...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gu)]
  if (labels.length !== 1) throw new InstrumentError(`渲染出 ${labels.length} 個 <label>(應為 1)—— harness 或 FieldLabel 結構變了`)
  const [, attrs, inner] = labels[0]
  const problems = []
  const nested = inner.match(LABELABLE)
  if (nested) problems.push(`<label> 裡有可被標籤的 <${nested[1]}>(HTML 不准;ⓘ 要是 label 的兄弟)`)
  const text = inner.replace(/<[^>]+>/gu, '')
  if (text.includes(INFO_TEXT) || inner.includes(INFO_TEXT)) problems.push('<label> 的內容含 ⓘ 的說明文字(控件的讀屏名稱會把說明一起念進去)')
  if (!/\sfor="tax-id"/u.test(attrs)) problems.push('<label> 的 for 沒有指向 Field 的 id(tax-id)')
  if (!/\sid="tax-id-label"/u.test(attrs)) problems.push('<label> 的 id 不是 Field 推出的 tax-id-label(控件的 aria-labelledby 會接不到)')
  if (!html.includes(`aria-label="${INFO_TEXT}"`)) problems.push('ⓘ 鈕不見了(找不到帶說明文字的 aria-label)—— 不能靠拿掉 ⓘ 讓這條綠')
  return problems
}

// 逐一檢查完整的 id 清單，錯誤接對了也不能留下已撤下的說明。
// 計數由 layout effect 登記，伺服器渲染只驗控件端的 id 與順序。計數節點由 link-input-error-text-invariant 在瀏覽器驗。
function referenceProblems(html) {
  if (!html) throw new InstrumentError('沒有渲染出欄位接線樣本')
  const problems = []
  const controls = html.match(/<(?:input|textarea)\b[^>]*>/gu) ?? []
  const ids = [...html.matchAll(/\sid="([^"]+)"/gu)].map((m) => m[1])
  for (const [id, description, error] of [
    ['plain'], ['bad', undefined, 'bad-error'], ['both', 'both-description', 'both-error'],
    ['custom', 'help'], ['caller', 'external'], ['only', 'only-count'], ['notes', 'notes-description notes-count'],
  ]) {
    const tag = controls.find((s) => s.includes(` id="${id}"`))
    if (!tag) throw new InstrumentError(`找不到控件 ${id}`)
    const actual = tag.match(/\saria-describedby="([^"]*)"/u)?.[1]
    const message = tag.match(/\saria-errormessage="([^"]*)"/u)?.[1]
    if (actual !== description) problems.push(`(四)${id} 的 aria-describedby 應為 ${description ?? '未設定'}，實際為 ${actual ?? '未設定'}`)
    if (message !== error) problems.push(`(四)${id} 的 aria-errormessage 未與錯誤同步`)
    for (const ref of [...(description?.split(' ') ?? []), error]) {
      if (ref && ref !== id + '-count' && ids.filter((value) => value === ref).length !== 1) problems.push(`(四)${id} 找不到唯一的 ${ref}`)
    }
  }
  for (const id of ['plain', 'custom']) {
    if (!html.includes(`data-public-description="${id}-description"`)) problems.push(`(四)${id} 的公開 descriptionId 改變`)
  }
  return problems
}

/** 打包 + 渲染(mutate = selftest 的突變);回傳違反清單 */
async function renderedLabelProblems(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: LABEL_HARNESS, harnessName: 'field-label-info-harness.tsx', mutate })
  delete globalThis.__fieldLabelMarkup
  delete globalThis.__fieldReferences
  try { new Function(code)() } catch (error) { throw new InstrumentError(`harness 執行失敗:${String(error?.message ?? error).split('\n')[0]}`) }
  const html = globalThis.__fieldLabelMarkup
  if (typeof html !== 'string' || !html) throw new InstrumentError('harness 沒有渲染出任何 HTML')
  return [...labelMarkupProblems(html), ...referenceProblems(globalThis.__fieldReferences)]
}

/** 2026-11-26 前的結構:ⓘ 住在 <label> 裡(split 恆 false = 單一 <label> 包住文字與 ⓘ) */
const SPLIT_LINE = /const split = \(showInfo \|\| labelAction != null\) && !isViewMode/u
const mutantInfoInsideLabel = () => mutantFor(SOURCE_ROOT, 'components/Field/field.tsx',
  (src) => replaceOnce(src, SPLIT_LINE, 'const split = false'))

// ── 保證(三):標籤行的次要動作 <FieldLabelAction>(field.spec.md「Field 次要 action 的預留位置」;0.1.0-beta.158,BL-016)──
// 四格:一般(desc)/ 停用的 Field(rem)/ 沒有 FieldLabel(nolabel)/ 水平排(hz)。各自渲染成一段 HTML。
const ACTION_TEXT = '從範本帶入'
const ACTION_HARNESS = `
import { renderToStaticMarkup } from 'react-dom/server'
import { Field, FieldLabel, FieldLabelAction } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
const warn = console.warn
console.warn = () => {}
globalThis.__fieldLabelActionMarkup = {
  desc: renderToStaticMarkup(<Field id="desc" required><FieldLabel>描述</FieldLabel><FieldLabelAction>${ACTION_TEXT}</FieldLabelAction><Input placeholder="這個任務要完成什麼" /></Field>),
  rem: renderToStaticMarkup(<Field id="rem" disabled><FieldLabel>提醒</FieldLabel><FieldLabelAction>重設</FieldLabelAction><Input placeholder="截止前 1 天" /></Field>),
  nolabel: renderToStaticMarkup(<Field id="nolabel"><FieldLabelAction>全選</FieldLabelAction><Input placeholder="輸入姓名搜尋" /></Field>),
  hz: renderToStaticMarkup(<Field id="hz" orientation="horizontal"><FieldLabel>提醒</FieldLabel><FieldLabelAction>重設</FieldLabelAction><Input placeholder="截止前 1 天" /></Field>),
}
console.warn = warn
`
/** 動作鈕的開標籤(data-field-slot="label-action");沒有 = null */
const actionTag = (html) => html.match(/<button\b[^>]*data-field-slot="label-action"[^>]*>/u)?.[0] ?? null
/** 不增高的盒子條件(field.spec.md 該段硬約束 (1)(2)(3)):不得有上下 / 四邊內距、固定高、最小高的 class */
const BOX_GROWING_CLASS = /(?:^|\s)(?:p|py|pt|pb|h|min-h)-\S+/u

/** 純函式:四格 HTML → 違反了哪幾條(空陣列 = 綠) */
export function labelActionMarkupProblems({ desc, rem, nolabel, hz }) {
  const problems = []
  for (const [name, html] of Object.entries({ desc, rem, nolabel, hz })) {
    if (typeof html !== 'string' || !html) throw new InstrumentError(`保證(三)的 ${name} 沒有渲染出 HTML`)
  }
  // desc:動作在 <label> 外、標籤文字不含動作的字、for / id 照舊、讀屏描述指向標籤、type=button、單行無內距
  const labels = [...desc.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gu)]
  if (labels.length !== 1) throw new InstrumentError(`保證(三)渲染出 ${labels.length} 個 <label>(應為 1)`)
  const [, attrs, inner] = labels[0]
  if (LABELABLE.test(inner)) problems.push('(三)<label> 裡有可被標籤的元素 —— 次要動作要是 label 的兄弟(HTML 不准 label 含按鈕)')
  if (inner.replace(/<[^>]+>/gu, '').includes(ACTION_TEXT)) problems.push('(三)<label> 的文字含次要動作的字(控件的讀屏名稱會把它一起念進去)')
  if (!/\sfor="desc"/u.test(attrs) || !/\sid="desc-label"/u.test(attrs)) problems.push('(三)有次要動作時 <label> 的 for / id 沒有照舊指向 Field 的 id')
  const tag = actionTag(desc)
  if (!tag) problems.push('(三)次要動作沒有畫出來(找不到 data-field-slot="label-action")—— 不能靠拿掉它讓這條綠')
  else {
    if (!/\stype="button"/u.test(tag)) problems.push('(三)次要動作不是 type="button"(在 <form> 裡會被當成送出鈕)')
    if (!/\saria-describedby="desc-label"/u.test(tag)) problems.push('(三)次要動作的 aria-describedby 沒有指向欄位標籤(desc-label)')
    const cls = tag.match(/\sclass="([^"]*)"/u)?.[1] ?? ''
    if (!/(?:^|\s)text-body(?:\s|$)/u.test(cls)) problems.push('(三)次要動作的字級行高不是 FIELD_TEXT_CLASS(text-body)—— 與標籤不等高')
    if (!/(?:^|\s)whitespace-nowrap(?:\s|$)/u.test(cls)) problems.push('(三)次要動作沒有 whitespace-nowrap(換行 = 標籤行變高)')
    const grow = cls.match(BOX_GROWING_CLASS)
    if (grow) problems.push(`(三)次要動作帶了會撐高標籤行的 class「${grow[0].trim()}」(不得有內距 / 固定高)`)
    if (/\sdisabled=""/u.test(tag)) problems.push('(三)沒停用的 Field 裡次要動作卻是停用')
  }
  // 位置:在標籤那一格(data-field-slot="label")裡、控件之前
  const labelAt = desc.indexOf('data-field-slot="label"')
  const actionAt = desc.indexOf('data-field-slot="label-action"')
  const controlAt = desc.indexOf('data-field-slot="control"')
  if (tag && !(labelAt >= 0 && labelAt < actionAt && actionAt < controlAt)) problems.push('(三)次要動作不在標籤行(應在 data-field-slot="label" 那一格裡、控件之前)')
  // rem:Field 停用 → 動作跟著停用
  const remTag = actionTag(rem)
  if (!remTag) problems.push('(三)停用的 Field 沒有畫出次要動作')
  else if (!/\sdisabled=""/u.test(remTag)) problems.push('(三)Field 停用時次要動作沒有跟著停用(M24 停用優先)')
  // nolabel:沒有 FieldLabel = 沒有標籤行 = 不畫
  if (actionTag(nolabel)) problems.push('(三)沒有 FieldLabel 的 Field 卻畫了次要動作(沒有標籤行就沒有這個位置)')
  // hz:水平排同樣在標籤那一格、控件之前
  const hzLabel = hz.indexOf('data-field-slot="label"')
  const hzAction = hz.indexOf('data-field-slot="label-action"')
  const hzControl = hz.indexOf('data-field-slot="control"')
  if (!(hzLabel >= 0 && hzLabel < hzAction && hzAction < hzControl)) problems.push('(三)水平排的次要動作不在標籤欄裡')
  return problems
}

async function renderedLabelActionProblems(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: ACTION_HARNESS, harnessName: 'field-label-action-harness.tsx', mutate })
  delete globalThis.__fieldLabelActionMarkup
  try { new Function(code)() } catch (error) { throw new InstrumentError(`保證(三)harness 執行失敗:${String(error?.message ?? error).split('\n')[0]}`) }
  const markup = globalThis.__fieldLabelActionMarkup
  if (!markup || typeof markup !== 'object') throw new InstrumentError('保證(三)harness 沒有渲染出任何 HTML')
  return labelActionMarkupProblems(markup)
}

// ── 保證(五):非編輯外殼照樣帶 Field 的 id(BL-414)──
const SHELL_CONTROLS = {
  Input: `<Input value="專案名稱" />`, InputEmpty: `<Input value={null} />`, Textarea: `<Textarea value="說明" />`, TextareaEmpty: `<Textarea value={null} />`,
  NumberInput: `<NumberInput value={12} />`, LinkInput: `<LinkInput value="https://example.com/spec" />`, Select: `<Select options={OPTIONS} value="open" />`,
  Combobox: `<Combobox options={OPTIONS} value={['open']} />`, DatePicker: `<DatePicker value="2026-05-01" />`, DatePickerRange: `<DatePickerRange />`,
  TimePicker: `<TimePicker value="10:00" />`, PeoplePicker: `<PeoplePicker people={PEOPLE} value="lin" />`, Checkbox: `<Checkbox checked />`, Switch: `<Switch checked />`,
}
const SHELL_HARNESS = `
import { renderToStaticMarkup } from 'react-dom/server'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DatePicker, DatePickerRange } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
const OPTIONS = [{ value: 'open', label: '處理中' }]
const PEOPLE = [{ id: 'lin', name: '林怡君' }]
const warn = console.warn
console.warn = () => {}
const controls = { ${Object.entries(SHELL_CONTROLS).map(([name, jsx]) => `${name}: ${jsx}`).join(',\n  ')} }
globalThis.__fieldShells = Object.fromEntries(Object.entries(controls).flatMap(([name, control]) => ['edit', 'readonly', 'disabled'].map((state) => [
  name + ':' + state,
  renderToStaticMarkup(<TooltipProvider><Field id="shell" mode={state === 'readonly' ? 'readonly' : undefined} disabled={state === 'disabled'}><FieldLabel>欄位名稱</FieldLabel>{control}</Field></TooltipProvider>),
])))
console.warn = warn
`
/** 純函式:每格 HTML → `<label for>` 指得到剛好一個元素(空陣列 = 綠) */
export function shellIdProblems(shells) {
  const problems = []
  for (const name of Object.keys(SHELL_CONTROLS)) for (const state of ['edit', 'readonly', 'disabled']) {
    const html = shells?.[`${name}:${state}`]
    if (typeof html !== 'string' || !/<label\b[^>]*\sfor="shell"/u.test(html)) throw new InstrumentError(`保證(五)的 ${name}:${state} 沒有渲染出 <label for>`)
    const count = (html.match(/\sid="shell"/gu) ?? []).length
    if (count !== 1) problems.push(`(五)${name} ${state}:<label for> 要指到剛好一個元素，實際 ${count} 個帶 Field 的 id`)
  }
  return problems
}
async function renderedShellProblems(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: SHELL_HARNESS, harnessName: 'field-shell-id-harness.tsx', mutate })
  delete globalThis.__fieldShells
  try { new Function(code)() } catch (error) { throw new InstrumentError(`保證(五)harness 執行失敗:${String(error?.message ?? error).split('\n')[0]}`) }
  return shellIdProblems(globalThis.__fieldShells)
}
/** BL-414 前:唯讀 / 停用外殼不帶 id */
const mutantShellWithoutId = () => mutantFor(SOURCE_ROOT, 'components/Field/field-wrapper.tsx',
  (src) => replaceOnce(replaceOnce(src, /if \(mode !== 'readonly'\) return name\.id \? \{ id: name\.id \} : \{\}/u, "if (mode !== 'readonly') return {}"), /\n    id: name\.id,\n/u, '\n'))

const FIELD_TSX = 'components/Field/field.tsx'
const ACTION_CLASS_LINE = /'inline-flex shrink-0 whitespace-nowrap font-medium rounded-md select-none'/u
/** 保證(三)的突變:每一個都必須剛好讓「它負責的那一條」紅 */
const ACTION_MUTANTS = [
  ['動作塞回 <label> 裡(split 不看次要動作)', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, SPLIT_LINE, 'const split = showInfo && !isViewMode')), '可被標籤的元素'],
  ['拿掉 whitespace-nowrap', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, ACTION_CLASS_LINE, "'inline-flex shrink-0 font-medium rounded-md select-none'")), 'whitespace-nowrap'],
  ['動作加上下內距', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, ACTION_CLASS_LINE, "'inline-flex shrink-0 whitespace-nowrap font-medium rounded-md select-none py-1'")), '撐高標籤行'],
  ['停用不跟 Field', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, /const disabled = Boolean\(disabledProp\) \|\| \(ctx\?\.disabled \?\? false\)/u, 'const disabled = Boolean(disabledProp)')), '沒有跟著停用'],
  ['沒有 FieldLabel 照畫(標籤行以外的位置)', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, /\{labelArea\}\n(\s*)\{controlArea\}/u, '{labelArea}\n$1{labelNodes.length === 0 && labelActionNodes}\n$1{controlArea}')), '沒有 FieldLabel'],
]
const SCAN_ROOTS = ['packages/design-system/src', 'apps']
// Field 家族的可編輯控件(field-controls.spec.md「4 Field control」)
const CONTROLS = 'Input|Textarea|Select|Combobox|DatePicker|TimePicker|DateTimePicker|NumberInput|PeoplePicker|SearchInput'
const CONTROL_WITH_ID = new RegExp(`<(?:${CONTROLS})\\b[^>]*\\sid=`, 'u')
// 往前看的視窗:Field 開標籤到控件之間通常 1-6 行,給 12 行餘裕
const LOOKBACK = 12

/** @returns {{line:number, text:string}[]} 這份原始碼裡的違規 */
export function findFieldLabelBindingViolations(source) {
  const lines = source.split('\n')
  const out = []
  for (let i = 0; i < lines.length; i += 1) {
    if (!CONTROL_WITH_ID.test(lines[i])) continue
    const window = lines.slice(Math.max(0, i - LOOKBACK), i + 1)
    // 必須是「這個控件所在的 Field」:視窗內最後一個 <Field 之後不得有 </Field>
    const text = window.join('\n')
    const openAt = text.lastIndexOf('<Field')
    if (openAt < 0) continue
    const after = text.slice(openAt)
    if (after.includes('</Field>')) continue
    // 沒有 FieldLabel 就沒有 htmlFor 要對,不算違規
    if (!after.includes('<FieldLabel')) continue
    // Field 自己帶了 id → 消費端已經走正解(控件那個 id 才是多餘的,但不會斷關聯)
    const fieldTag = after.slice(0, after.indexOf('>') + 1)
    if (/\sid=/.test(fieldTag)) continue
    out.push({ line: i + 1, text: lines[i].trim().slice(0, 110) })
  }
  return out
}

if (SELFTEST) {
  const bad = `
    <Field>
      <FieldLabel>標題</FieldLabel>
      <Input id="my-input" value={v} />
    </Field>`
  const goodFieldId = `
    <Field id="my-input">
      <FieldLabel>標題</FieldLabel>
      <Input value={v} />
    </Field>`
  const goodNoLabel = `
    <Field>
      <Input id="my-input" value={v} />
    </Field>`
  const goodOutside = `
    <div>
      <Input id="my-input" value={v} />
    </div>`
  const results = [
    ['壞的必須抓到', findFieldLabelBindingViolations(bad).length === 1],
    ['id 給 Field 的不得誤報', findFieldLabelBindingViolations(goodFieldId).length === 0],
    ['沒有 FieldLabel 的不得誤報', findFieldLabelBindingViolations(goodNoLabel).length === 0],
    ['不在 Field 內的不得誤報', findFieldLabelBindingViolations(goodOutside).length === 0],
  ]
  // 保證(二)的對照組:突變(ⓘ 住回 label 裡)必紅、現行必綠;純函式的合成樣本各紅一面
  try {
    const mutate = mutantInfoInsideLabel()
    const mutantProblems = await renderedLabelProblems(mutate)
    mutate.assertApplied()
    const currentProblems = await renderedLabelProblems()
    results.push(
      ['(二)ⓘ 住回 <label> 裡(2026-11-26 前的結構)必紅', mutantProblems.some((p) => p.includes('<button>')) && mutantProblems.some((p) => p.includes('說明文字'))],
      ['(二 / 四)現行原始碼必綠', currentProblems.length === 0],
      ['(四)錯誤關聯正確但仍指向已撤下的說明必紅', referenceProblems(globalThis.__fieldReferences.replace('aria-errormessage="bad-error"', 'aria-errormessage="bad-error" aria-describedby="bad-description"')).some((p) => p.includes('bad 的 aria-describedby'))],
      ['(二)合成:label 沒有 for 必紅', labelMarkupProblems(`<span><label id="tax-id-label">統一編號</label><button aria-label="${INFO_TEXT}"></button></span>`).some((p) => p.includes('for'))],
      ['(二)合成:拿掉 ⓘ 不得讓它綠', labelMarkupProblems('<label for="tax-id" id="tax-id-label">統一編號</label>').some((p) => p.includes('ⓘ 鈕不見了'))],
    )
    // 保證(三)的對照組:現行必綠;每個突變必紅、而且紅在它負責的那一條
    const currentActionProblems = await renderedLabelActionProblems()
    results.push(['(三)現行原始碼必綠', currentActionProblems.length === 0])
    if (currentActionProblems.length) for (const p of currentActionProblems) console.error(`   現行:${p}`)
    for (const [name, make, expect] of ACTION_MUTANTS) {
      const mutate = make()
      const problems = await renderedLabelActionProblems(mutate)
      mutate.assertApplied()
      results.push([`(三)突變「${name}」必紅在「${expect}」`, problems.some((p) => p.includes(expect))])
    }
    const shellMutate = mutantShellWithoutId()
    const shellMutant = await renderedShellProblems(shellMutate)
    shellMutate.assertApplied()
    const shellCurrent = await renderedShellProblems()
    for (const p of shellCurrent) console.error(`   現行:${p}`)
    results.push(
      ['(五)現行原始碼必綠', shellCurrent.length === 0],
      ['(五)突變「非編輯外殼不帶 id」必紅在 NumberInput 唯讀與 Select 停用', ['NumberInput readonly', 'Select disabled'].every((key) => shellMutant.some((p) => p.includes(key)))],
    )
  } catch (error) {
    if (error instanceof InstrumentError) { console.error(`INSTRUMENT-FAIL field-label-binding(二/三/四/五):${error.message}`); process.exit(2) }
    throw error
  }
  let ok = true
  for (const [name, pass] of results) { if (!pass) ok = false; console.log(`${pass ? '✓' : '✗'} selftest:${name}`) }
  console.log(ok ? '✓ selftest:壞的抓得到、好的不誤報' : '✗ selftest 不符')
  process.exit(ok ? 0 : 1)
}

const files = []
const walk = (dir) => {
  let names
  try { names = readdirSync(dir) } catch { return }
  for (const name of names) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full)
    else if (full.endsWith('.tsx')) files.push(full)
  }
}
for (const root of SCAN_ROOTS) walk(join(ROOT, root))

const violations = []
for (const file of files.sort()) {
  for (const hit of findFieldLabelBindingViolations(readFileSync(file, 'utf8'))) {
    violations.push(`${relative(ROOT, file)}:${hit.line}  ${hit.text}`)
  }
}

let labelProblems
let actionProblems
try {
  labelProblems = [...await renderedLabelProblems(), ...await renderedShellProblems()]
  actionProblems = await renderedLabelActionProblems()
} catch (error) {
  if (error instanceof InstrumentError) { console.error(`INSTRUMENT-FAIL field-label-binding(二/三/四/五):${error.message}`); process.exit(2) }
  throw error
}

if (violations.length || labelProblems.length || actionProblems.length) {
  if (actionProblems.length) {
    console.error(`❌ <FieldLabelAction> 不合規(${actionProblems.length} 條;packages/design-system/src/components/Field/field.tsx FieldLabel / FieldLabelAction):`)
    for (const p of actionProblems) console.error(`   - ${p}`)
    console.error('   正解見 field.spec.md「Field 次要 action 的預留位置」:標籤行右端、不在 <label> 裡、與標籤同字級同行高、不換行、沒有內距。')
  }
  if (violations.length) {
    console.error(`❌ Field 內的控件自帶 id,標籤關聯會沉默斷掉(${violations.length} 處):`)
    for (const v of violations) console.error(`   - ${v}`)
    console.error('   正解:把 id 給 <Field id="...">,控件經 fieldCtx 繼承同一個 id,FieldLabel 的 htmlFor 才對得上。')
  }
  if (labelProblems.length) {
    console.error(`❌ 欄位的標籤或讀屏關聯不合規(${labelProblems.length} 條;packages/design-system/src/components/Field/field.tsx FieldLabel):`)
    for (const p of labelProblems) console.error(`   - ${p}`)
    console.error('   見 field.spec.md「FieldLabel `info` icon」與「驗證與 aria 屬性」。')
  }
  process.exit(1)
}
console.log(`✅ field-label-binding-invariant PASS(掃 ${files.length} 個 .tsx;Field 內的控件都沒有自帶 id;<FieldLabel info> 的 <label> 裡沒有可被標籤的元素、不含說明文字，說明與錯誤 id 接線正確;唯讀 / 停用外殼照樣帶 Field 的 id;<FieldLabelAction> 在標籤行、不在 <label> 裡、單行無內距、停用跟 Field、沒有標籤不畫)`)
// 明寫結束碼:harness 在本程序裡渲染(new Function),React 19(範圍內最新依賴的樹,CI verify-browser-range-latest)的 react-dom/server
// 留著事件迴圈裡的東西,印完 PASS 程序不結束 —— 2026-12-03 本機實測 field-label-binding 在那棵樹上掛 20 分以上(BL-214 (C))。
process.exit(0)
