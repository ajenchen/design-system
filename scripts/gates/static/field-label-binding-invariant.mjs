#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Field/field.spec.md#驗證與 aria 屬性 「唯讀時換成一塊文字的控件,外殼接同一組說明、錯誤、必填」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Focus 行為 「**換成唯讀 / 停用外殼,`id` 照帶**(BL-414):有原生輸入或觸發欄位的控件(Input / Textarea / NumberInput / LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker / Checkbox / Switch)三種狀態都剛好一個元素帶同一個 id(自己的 `id` > Field 的;一格放一組控件時 Field 的 id 只給第一個,`./field.spec.md`「一個 Field 放一組控件」),`<FieldLabel>` 的 `for` 與錯誤摘要的 `#id` 連結才不會指空。」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Focus 行為 「Slider、Rating、選項群組不帶:它們靠 `aria-labelledby` 命名,帶了會搶走同一格裡輸入框的 `for`。閘:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(五)。」
 * @implements packages/design-system/src/components/Field/field.spec.md#FieldContext — 子元件如何讀 Field 狀態 「| `id` | FieldLabel 自動 `htmlFor`、Input 自動 `id`;一格放一組控件時只給第一個(見「一個 Field 放一組控件」) |」
 * @implements packages/design-system/src/components/Field/field.spec.md#Field 次要 action 的預留位置 「硬約束：**不得增加 label 行高度**（避免 field 被撐高）。」
 * @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#Size — 直接複用 `--field-height-*` 「**名稱**:放在 `<Field>` 裡時,群組名稱自動接 `FieldLabel`(`aria-labelledby` = `fieldCtx.labelId`,同 RadioGroup;`../Field/field-controls.spec.md`「Focus 行為」:選項群組靠 `aria-labelledby` 命名);自己給了 `aria-label` / `aria-labelledby` 就用自己的。不在 Field 裡時由使用端給 `aria-label`。」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#A11y 預設 「**名稱**:ChipGroup 若放在 `<Field>` 裡(一般不放,見「禁止事項」),群組名稱自動接 `FieldLabel`(`aria-labelledby` = `fieldCtx.labelId`,同 RadioGroup;`../Field/field-controls.spec.md`「Focus 行為」:選項群組靠 `aria-labelledby` 命名);自己給了 `aria-label` / `aria-labelledby` 就用自己的。不在 Field 裡時由使用端給 `aria-label`。」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#A11y 預設 「`role="slider"` 的 thumb **必須有 accessible name**」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#A11y 預設 「單 thumb **不會自動產生名稱**,2 顆以上每顆各有自己的泛稱(下面第 3 層)」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#A11y 預設 「2. **Field 自動接線**:包在 `<Field>` 內且未傳 `aria-label` 時,thumb 自動 `aria-labelledby` 接 `FieldLabel`(元件讀 `fieldCtx.labelId`),2 顆以上再接上每顆自己的泛稱,念成「價格區間 最小」「價格區間 最大」——此情境不需另傳 `aria-label`。」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#A11y 預設 「3. **泛稱**:兩者皆無時,2 顆 =「最小」「最大」、3 顆以上 =「第 N 個值，共 M 個」(= Radix 內建的 Minimum / Maximum / Value N of M,換語言經 I18nProvider `slider.minimum` / `slider.maximum` / `slider.thumb`);單 thumb 則**無名稱**(= 需靠上面兩層補)。」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#A11y 預設 「**說明與錯誤**:在 `<Field>` 內,`aria-describedby`、`aria-invalid`、`aria-errormessage` 自動接在 thumb 上(`../Field/field.spec.md`「驗證與 aria 屬性」);必填不接 —— `slider` 角色不支援 `aria-required`。」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#A11y 預設 「閘:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)。」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#鍵盤操作(Radix 原生,免手工) 「- **Tab**:在多個 thumb 間切換焦點(range mode);停用時 thumb 不佔 Tab 停留點」
 * @implements packages/design-system/src/components/Rating/rating.spec.md#A11y 預設 「- **disabled / loading**：`aria-disabled="true"` / `aria-busy="true"` + 星 `pointer-events-none`(容器 `cursor-not-allowed`,見「視覺 Token」Disabled 列)。`role="img"` 沒有 `aria-valuetext`,分數同 readOnly 要在名稱裡:`Field` 內自動念成「滿意度 3 星，共 5 星」;standalone 沒給 `aria-label` 時念「3 星，共 5 星」,有給就照給的念(要自己說出分數)」
 * @implements packages/design-system/src/components/Rating/rating.spec.md#A11y 預設 「- **說明**：`Field` 內自動 `aria-describedby` 接 `FieldDescription`,四種狀態都接」
 * @implements packages/design-system/src/components/Rating/rating.spec.md#邊界案例 「游標維持一般箭頭,不用禁止符號:唯讀的值本來就不能操作,不是「停用的控件」(`ds-canonical/references/hit-area-canonical.md` 滑過原則「四、其他東西滑過不變」)【AI 推導:照第四條】。」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#A11y 預設 「傳其他角色(例:`role="menuitemcheckbox"`)時只掛 `aria-disabled`,不掛 `aria-selected`」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#A11y 預設 「**Field 內**:說明、錯誤、必填自動接(`../Field/field.spec.md`「驗證與 aria 屬性」;閘 `scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)):」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#A11y 預設 「單一 Checkbox:`aria-describedby`、`aria-invalid`、`aria-errormessage`、`aria-required`,唯讀灰框同樣接。」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#A11y 預設 「CheckboxGroup:群組帶名稱、說明與 `aria-invalid`;`aria-errormessage` 由每個方框各自帶(`role="group"` 不在它的適用角色)。必填不接:`group` 不支援 `aria-required`,每格各帶會變成「每一項都要勾」。」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#A11y 預設 「唯讀灰框的半選輸出 `aria-checked="mixed"`。」
 * @implements packages/design-system/src/components/Checkbox/checkbox.spec.md#A11y 預設 「`view` 的名稱 = 欄位標籤 + 是 / 否 / 部分勾選,例「已同意條款 是」;自帶 `aria-label` 時照自帶的。」
 * @implements packages/design-system/src/components/Switch/switch.spec.md#A11y 預設 「**Field 內**:`aria-describedby`、`aria-invalid`、`aria-errormessage`、`aria-required` 自動接,唯讀灰框同樣接;`view` 的名稱 = 欄位標籤 + 是 / 否(同 `../Checkbox/checkbox.spec.md`「A11y 預設」)。」
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#A11y 預設 「**Field 內**:名稱、`aria-describedby`、`aria-invalid`、`aria-errormessage`、`aria-required` 自動接在 `radiogroup` 上。唯讀灰框與 `view` 是 `role="group"`(裡面沒有 radio),`aria-errormessage` / `aria-required` 不在它的適用角色,不接;名稱照樣是欄位標籤。」
 * @implements packages/design-system/src/components/SelectionControl/selection-item.spec.md#何時用 / 何時不用 「**裸用禁止；內部由 Checkbox / RadioGroup 組合消費允許**——consumer 與展示範例一律走公開 `<Checkbox label>` / `<RadioGroupItem label>` 路徑（自動 wire id/htmlFor）；primitive 自家 stories 展示自身 API 為唯一裸用豁免,裸用時仍要把 `htmlFor` 接到控件的 id(點文字會觸發控件,見「A11y 預設」;閘 `scripts/gates/static/field-label-binding-invariant.mjs` 保證(七))。」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「(自己寫的 `cell`、表頭、列操作同一條):不拿它的 `id`,點標籤不會跳進格子;」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「沒給時:下拉、日期、時間、勾選群組、單選群組、滑桿、評分念欄位標籤;其餘只念自己的字」
 * @implements packages/design-system/src/components/FileUpload/file-upload.spec.md#dropzone children 插槽 vs 預設結構 「children 就是拖放區的直接子元素,中間不多包一層」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#邊界狀態 「提示照樣能用、畫面不壞。`Tooltip` 在外層一份都沒有時就地補一份」
 * @gate-contract
 *   保證: `<Field>` 內的可編輯控件不得自帶 `id` —— 否則 FieldLabel 的 htmlFor 會指向不存在的元素,
 *         標籤與控件的關聯**沉默斷掉**(畫面正常,只有輔助技術壞掉;axe 報 label,critical)。
 *         (0.1.0-beta.168 起控件自帶 `id` 時 Field 掛上後把標籤改指它,form-validation-contract-invariant G-own-id 量;伺服器先畫的那一版與錯誤摘要的連結仍指 Field 的 `id`,
 *         DS 自己的範例照舊把 `id` 給 Field。)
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
 *        與保證(二)共用打包，檢查沒有說明、只剩錯誤、說明和錯誤並存、自訂 id、計數與兩段說明。多接一個不存在的 id、兩段掛同一個 id 都要紅。
 *        包在自己的小元件裡、後來才出現的說明要在瀏覽器裡掛上才登記，由 form-validation-contract-invariant G-description 量。
 *   保證(五，BL-414) 有原生輸入 / 觸發欄位的控件(下面 SHELL_CONTROLS)，三種狀態(可編輯 / 唯讀 / 停用)都剛好一個元素帶 Field 的 id ——
 *        `<label for>`、錯誤摘要的 `#id` 連結換成非編輯外殼後照樣指得到。沒有原生輸入的(Slider、Rating、選項群組)不在內:
 *        它們靠 aria-labelledby 命名，掛 id 反而會搶走同一格裡輸入框的 `for`(滑桿 + 數字框)。
 *   紅(五): 任一格的 `for` 指不到或 id 重複 → 指名控件與狀態 exit 1;--selftest 把非編輯外殼的 id 拿掉必紅。
 *   保證(六) 選取類與滑桿類控件(Slider / Rating / Checkbox / Switch / RadioGroup / CheckboxGroup)在 Field 裡的讀屏資訊齊全:
 *        名稱 = 欄位標籤 + 分得出彼此的那一段(範圍滑桿的最小 / 最大、停用與載入評分的分數、純顯示的是 / 否);說明、錯誤、必填接在
 *        真正帶角色的那個元素上,而且只給 WAI-ARIA 1.2 支援的角色;停用的滑桿把手不佔 Tab;唯讀半選是 aria-checked="mixed"。
 *        SegmentedControl 與 ChipGroup(換行 / 捲動 / 選單三種排法)的群組名稱同樣接欄位標籤,自己給了 aria-label / aria-labelledby 就不蓋。
 *        FileUpload 兩種觸發外觀的名稱 = 欄位標籤 + 自己的字(file-upload.spec.md「放進 Field」名稱與說明列);按鈕前面還有輸入框時也一樣
 *        (拖放區指回自己,掛載後的 id 才算數 → 那支瀏覽器閘的 G-one-id 量)。產品給拖放區的內容是它的直接子元素,欄位裡、外都不多包一層。
 *        評分、選項群組、唯讀的 Checkbox / Switch 自己給了 aria-label 也不被欄位標籤蓋掉(field.spec.md「一個 Field 放一組控件」)。
 *        選單項(MenuItem)的 aria-selected 只給 role=option;換成別的角色(可打勾的列)或巢在外層選單裡都不帶(BL-962)。
 *        唯讀時換成一塊文字的控件(Select / Combobox / DatePicker / DatePickerRange / TimePicker / NumberInput / PeoplePicker)同樣接說明、錯誤、必填(群組不接必填)。
 *        評分停用時的游標:可以點的 = 禁止符號,唯讀的值 = 一般箭頭(BL-960)。
 *        放在 Field 裡的表格(內建型別的格子、產品自己寫的 cell、表頭、列操作):沒有一個控件拿到這個 Field 的 id;沒有另外命名的控件,
 *        只有下拉、群組、滑桿、評分接欄位標籤,其餘念自己的字(field.spec.md「一個 Field 放一組控件」;排序清單的列、從 Field 裡打開的浮層是同一條,浮層由那支瀏覽器閘的 G-popup 量)。
 *        一格兩個控件掛載後的 id 與名稱要真的跑效果,由 scripts/gates/browser/form-validation-contract-invariant.mjs 的 G- 四列量。
 *   紅(六): 任一格不符 → 指名哪一格 exit 1;--selftest 逐一造回修前的寫法(CONTROL_MUTANTS),各自必紅在它負責的那一條。
 *   保證(七) 直接用 `<SelectionItem>` 的地方要給 `htmlFor`(selection-item.spec.md「A11y 預設」:點文字會觸發控件),沒給 = 點名字沒反應。
 *        原始碼掃描,範圍同保證(一);還沒修的檔登記在 UNBOUND_PENDING(處數對不上就紅)。紅(七): 列出檔名行號 exit 1(--selftest 以合成片段驗兩面)。
 *   保證(八,BL-816) 外層沒包 TooltipProvider,帶提示的元件照樣畫得出來(tooltip.spec.md「邊界狀態」):(五)那一批控件的可編輯 / 唯讀 / 停用 / 純顯示,
 *        加多選選人欄位與只有圖示的按鈕,逐格各畫一次有包與沒包,沒包不丟錯、畫出來的 HTML 跟有包的一字不差。
 *   紅(八): 任一格丟錯或不同 → 指名控件與狀態 exit 1;--selftest 拿掉 Tooltip 就地補的那一份必紅(Input / Select / Combobox / PeoplePicker / 圖示鈕)。
 *   綠(二 / 三 / 四 / 五 / 六 / 七 / 八): 現行原始碼都 0 條。
 * Field 內的控件不得自帶 `id` —— 否則標籤與控件的關聯會**沉默斷掉**(2026-09-21)
 *
 * 形狀:
 *   <Field>                       ← Field 自己 useId() 產生 id,FieldLabel 的 htmlFor 指向它
 *     <FieldLabel>標題</FieldLabel>
 *     <Input id="my-input" />     ← 控件用自己的 id(自己的 `id` 優先,field-context.ts useFieldControlIdentity),覆蓋掉 Field 的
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
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { InstrumentError, bundleDsHarness, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { sourceFiles } from '../../lib/source-files.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
/** 打包 / 突變量的原始碼樹(`--root=`;沒給 = 本 repo) */
const SOURCE_ROOT = resolveSourceRoot()
const SELFTEST = process.argv.includes('--selftest')

// ── 保證(二):FieldLabel info 渲染出的 <label> 不含可被標籤的元素 ──
const INFO_TEXT = '開立公司發票才需要填寫;個人發票可以留空'
// 四段 harness 共用的開頭:根層包 TooltipProvider,跟產品一樣(packages/design-system/README.md「App-level Provider(必要)」)。
// 截斷字、標籤、輸入框都可能掛 Tooltip;逐段自己記得包會漏(Input 唯讀 / 停用看全文上線後,沒包的兩段整支當掉,run 51069486243)。
const RENDER = `
import { renderToStaticMarkup } from 'react-dom/server'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
const render = (element) => renderToStaticMarkup(<TooltipProvider>{element}</TooltipProvider>)`
const LABEL_HARNESS = `${RENDER}
import { Field, FieldLabel, FieldDescription, FieldError, useFieldState } from '@/design-system/components/Field/field'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Input } from '@/design-system/components/Input/input'
function PublicId() {
  return <span data-public-description={useFieldState()?.descriptionId} />
}
globalThis.__fieldLabelMarkup = render(
  <Field id="tax-id"><FieldLabel info=${JSON.stringify(INFO_TEXT)}>統一編號</FieldLabel><Input placeholder="8 碼數字" /></Field>
)
globalThis.__fieldReferences = render(<>
  <Field id="plain"><Input /><PublicId /></Field>
  <Field id="bad" invalid><Input /><FieldError>已有同名範本</FieldError></Field>
  <Field id="both" invalid><Input /><FieldDescription>僅供團隊使用</FieldDescription><FieldError>請更名</FieldError></Field>
  <Field id="custom"><Input /><FieldDescription id="help">輸入單號</FieldDescription><PublicId /></Field>
  <span id="external">其他說明</span>
  <Field id="caller"><Input aria-describedby="external" /><FieldDescription>備註</FieldDescription></Field>
  <Field id="only"><Input showCount /></Field>
  <Field id="notes"><Textarea showCount /><FieldDescription>備註</FieldDescription></Field>
  <Field id="two"><Input /><FieldDescription>備註</FieldDescription><FieldDescription>範例</FieldDescription></Field>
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
    ['two', 'two-description two-description-2'],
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
const ACTION_HARNESS = `${RENDER}
import { Field, FieldLabel, FieldLabelAction } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
const warn = console.warn
console.warn = () => {}
globalThis.__fieldLabelActionMarkup = {
  desc: render(<Field id="desc" required><FieldLabel>描述</FieldLabel><FieldLabelAction>${ACTION_TEXT}</FieldLabelAction><Input placeholder="這個任務要完成什麼" /></Field>),
  rem: render(<Field id="rem" disabled><FieldLabel>提醒</FieldLabel><FieldLabelAction>重設</FieldLabelAction><Input placeholder="截止前 1 天" /></Field>),
  nolabel: render(<Field id="nolabel"><FieldLabelAction>全選</FieldLabelAction><Input placeholder="輸入姓名搜尋" /></Field>),
  hz: render(<Field id="hz" orientation="horizontal"><FieldLabel>提醒</FieldLabel><FieldLabelAction>重設</FieldLabelAction><Input placeholder="截止前 1 天" /></Field>),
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
/** (五)(八)共用:SHELL_CONTROLS 用到的元件與資料 */
const CONTROL_IMPORTS = `import { Input } from '@/design-system/components/Input/input'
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
const PEOPLE = [{ id: 'lin', name: '林怡君' }]`
const SHELL_HARNESS = `${RENDER}
import { Field, FieldLabel } from '@/design-system/components/Field/field'
${CONTROL_IMPORTS}
const warn = console.warn
console.warn = () => {}
const controls = { ${Object.entries(SHELL_CONTROLS).map(([name, jsx]) => `${name}: ${jsx}`).join(',\n  ')} }
globalThis.__fieldShells = Object.fromEntries(Object.entries(controls).flatMap(([name, control]) => ['edit', 'readonly', 'disabled'].map((state) => [
  name + ':' + state,
  render(<Field id="shell" mode={state === 'readonly' ? 'readonly' : undefined} disabled={state === 'disabled'}><FieldLabel>欄位名稱</FieldLabel>{control}</Field>),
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

// ── 保證(八):外層沒包 TooltipProvider 照樣畫得出來(tooltip.spec.md「邊界狀態」;BL-816)──
const BARE_STATES = ['edit', 'readonly', 'disabled', 'view']
const BARE_CONTROLS = {
  ...SHELL_CONTROLS,
  PeoplePickerMultiple: `<PeoplePicker multiple people={PEOPLE} value={['lin']} />`,
  IconButton: `<Button iconOnly startIcon={Download} aria-label="匯出報表" />`,
  // 上面共用的那一格沒有值,哪一種狀態都不出提示
  DatePickerRangeFilled: `<DatePickerRange value={['2026-05-01', '2026-05-09']} />`,
}
const BARE_HARNESS = `${RENDER}
import { Download } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
${CONTROL_IMPORTS}
const warn = console.warn
console.warn = () => {}
const controls = { ${Object.entries(BARE_CONTROLS).map(([name, jsx]) => `${name}: ${jsx}`).join(',\n  ')} }
const attempt = (draw) => { try { return { html: draw() } } catch (error) { return { error: String(error?.message ?? error).split('\\n')[0] } } }
globalThis.__withoutProvider = Object.fromEntries(Object.entries(controls).flatMap(([name, control]) => ${JSON.stringify(BARE_STATES)}.map((state) => {
  const field = <Field mode={state === 'readonly' || state === 'view' ? state : undefined} disabled={state === 'disabled'}><FieldLabel>欄位名稱</FieldLabel>{control}</Field>
  return [name + ':' + state, { wrapped: attempt(() => render(field)), bare: attempt(() => renderToStaticMarkup(field)) }]
})))
console.warn = warn
`
/** 純函式:每格有包 / 沒包的結果 → 違反清單(空陣列 = 綠) */
export function bareProviderProblems(cells) {
  const problems = []
  for (const name of Object.keys(BARE_CONTROLS)) for (const state of BARE_STATES) {
    const cell = cells?.[`${name}:${state}`]
    if (!cell?.wrapped?.html) throw new InstrumentError(`保證(八)的 ${name}:${state} 有包 TooltipProvider 也沒畫出來:${cell?.wrapped?.error ?? '沒有這一格'}`)
    if (cell.bare.error) problems.push(`(八)${name} ${state}:沒包 TooltipProvider 就丟錯(${cell.bare.error})`)
    else if (cell.bare.html !== cell.wrapped.html) problems.push(`(八)${name} ${state}:沒包 TooltipProvider 畫出來的內容跟有包的不同`)
  }
  return problems
}
async function renderedBareProblems(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: BARE_HARNESS, harnessName: 'field-without-tooltip-provider-harness.tsx', mutate })
  delete globalThis.__withoutProvider
  try { new Function(code)() } catch (error) { throw new InstrumentError(`保證(八)harness 執行失敗:${String(error?.message ?? error).split('\n')[0]}`) }
  return bareProviderProblems(globalThis.__withoutProvider)
}
/** 0.1.0-beta.168 補這一段之前:Tooltip 找不到 Provider 就讓 Radix 丟錯 */
const mutantNoFallbackProvider = () => mutantFor(SOURCE_ROOT, 'components/Tooltip/tooltip.tsx',
  (src) => replaceOnce(src, /return insideProvider \? tooltip : <TooltipProvider>\{tooltip\}<\/TooltipProvider>/u, 'return tooltip'))

// ── 保證(六):選取類 / 滑桿類控件在 Field 裡的讀屏資訊 ──
const CONTROL_HARNESS = `${RENDER}
import { Field, FieldLabel, FieldDescription, FieldError } from '@/design-system/components/Field/field'
import { Slider } from '@/design-system/components/Slider/slider'
import { Rating } from '@/design-system/components/Rating/rating'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Switch } from '@/design-system/components/Switch/switch'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { Input } from '@/design-system/components/Input/input'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { SwitchIndicatorTrack } from '@/design-system/components/Switch/switch-track'
import { SortableList, SortableListItem } from '@/design-system/components/SortableList/sortable-list'
import { Select } from '@/design-system/components/Select/select'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { DatePicker, DatePickerRange } from '@/design-system/components/DatePicker/date-picker'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
const TOGGLES = {
  segmented: (props) => <SegmentedControl type="single" defaultValue="list" {...props}><SegmentedControlItem value="list">清單</SegmentedControlItem></SegmentedControl>,
  ...Object.fromEntries(['wrap', 'scroll', 'menu'].map((layout) => ['chip-' + layout,
    (props) => <ChipGroup type="multiple" layout={layout} {...props}><Chip value="bug">錯誤</Chip></ChipGroup>])),
}
const CONTROLS = {
  slider: <Slider defaultValue={[2000, 8000]} max={10000} />,
  rating: <Rating defaultValue={3} />,
  checkbox: <Checkbox defaultChecked />,
  switch: <Switch />,
  radio: <RadioGroup defaultValue="email"><RadioGroupItem value="email" label="電子郵件" /></RadioGroup>,
  group: <CheckboxGroup><Checkbox label="電子郵件" /></CheckboxGroup>,
}
const inField = (control, props = {}) => render(<Field id="f" {...props}><FieldLabel>欄位</FieldLabel>{control}<FieldDescription>說明</FieldDescription>{props.invalid && <FieldError>錯誤</FieldError>}</Field>)
const all = (props) => Object.fromEntries(Object.entries(CONTROLS).map(([name, control]) => [name, inField(control, props)]))
globalThis.__fieldControls = {
  plain: all({}), error: all({ invalid: true, required: true }), view: all({ mode: 'view' }), disabled: all({ disabled: true }),
  readonlyError: all({ mode: 'readonly', invalid: true, required: true }),
  readonlyBoxes: Object.fromEntries(Object.entries({
    combobox: { Select: <Select options={[{ value: 'open', label: '處理中' }]} value="open" />, Combobox: <Combobox options={[{ value: 'open', label: '處理中' }]} value={['open']} />, DatePicker: <DatePicker value="2026-05-01" />, DatePickerRange: <DatePickerRange />, TimePicker: <TimePicker value="10:00" /> },
    textbox: { NumberInput: <NumberInput value={12} /> },
    group: { PeoplePicker: <PeoplePicker people={[]} value={{ name: '林怡君' }} /> },
  }).map(([role, controls]) => [role, Object.fromEntries(Object.entries(controls).map(([name, control]) => [name, inField(control, { mode: 'readonly', invalid: true, required: true })]))])),
  people: Object.fromEntries(['readonly', 'disabled'].map((mode) => [mode, {
    field: inField(<PeoplePicker people={[]} value={{ name: '林怡君' }} />, { mode }),
    named: inField(<PeoplePicker people={[]} value={{ name: '林怡君' }} aria-label="自訂名稱" />, { mode }),
    alone: render(<PeoplePicker people={[]} value={{ name: '林怡君' }} mode={mode} />),
  }])),
  cellErrors: render(<>{['甲表', '乙表'].map((name) => <DataTable key={name} aria-label={name} data={[{ id: 'PO 1', qty: 1 }]} getRowId={(row) => row.id} columns={[{ id: 'qty', accessorKey: 'qty', header: '數量' }]} cellErrors={{ 'PO 1:qty': name + '的錯' }} />)}</>),
  range: { alone: render(<DatePickerRange />), plain: inField(<DatePickerRange value={['2026-07-08', '2026-07-01']} />), error: inField(<DatePickerRange value={['2026-07-08', '2026-07-01']} />, { invalid: true, required: true }) },
  sliderOne: inField(<Slider defaultValue={[60]} />), sliderAlone: render(<Slider defaultValue={[20, 80]} />),
  sliderThree: render(<Slider defaultValue={[20, 50, 80]} />), sliderNamed: render(<Slider aria-label="價格" defaultValue={[20, 80]} />),
  sliderDisabled: render(<Slider aria-label="音量" defaultValue={[60]} disabled />),
  ratingLabelled: inField(<Rating value={3} disabled aria-label="欄位" />), ratingLoading: inField(<Rating value={3} loading />), ratingAlone: render(<Rating value={3} disabled />),
  ratingNamed: render(<Rating value={3} disabled aria-label="已超過評分期限，評分 3 星" />),
  ratingReadonlyDisabled: render(<Rating value={4.7} readOnly disabled aria-label="平均評分 4.7 星，共 5 星" />),
  menuItem: {
    option: render(<MenuItem selected>每日摘要</MenuItem>),
    checkable: render(<MenuItem role="menuitemcheckbox" aria-checked switchIndicator={<SwitchIndicatorTrack size="md" checked />} checked selected disabled>每日摘要</MenuItem>),
    nested: render(<MenuItem role="presentation" selected disabled>每日摘要</MenuItem>),
  },
  viewEmptyRadio: inField(<RadioGroup><RadioGroupItem value="email" label="電子郵件" /></RadioGroup>, { mode: 'view' }),
  viewNamed: inField(<Checkbox checked aria-label="已同意服務條款" />, { mode: 'view' }),
  viewAlone: render(<Checkbox checked mode="view" />),
  mixed: inField(<Checkbox checked="indeterminate" />, { mode: 'readonly' }),
  owned: {
    '評分': [inField(<Rating defaultValue={3} aria-label="自訂名稱" />), 'slider'],
    RadioGroup: [inField(<RadioGroup aria-label="自訂名稱"><RadioGroupItem value="email" label="電子郵件" /></RadioGroup>), 'radiogroup'],
    '唯讀的 RadioGroup': [inField(<RadioGroup aria-label="自訂名稱"><RadioGroupItem value="email" label="電子郵件" /></RadioGroup>, { mode: 'readonly' }), 'group'],
    CheckboxGroup: [inField(<CheckboxGroup aria-label="自訂名稱"><Checkbox label="電子郵件" /></CheckboxGroup>), 'group'],
    '唯讀的 Checkbox': [inField(<Checkbox checked aria-label="自訂名稱" />, { mode: 'readonly' }), 'checkbox'],
    '唯讀的 Switch': [inField(<Switch checked aria-label="自訂名稱" />, { mode: 'readonly' }), 'switch'],
  },
  uploads: Object.fromEntries([['按鈕', <FileUpload variant="button" buttonLabel="附上照片" />], ['拖放區', <FileUpload>把照片拖到這裡</FileUpload>]].map(([name, upload]) => [name, {
    alone: inField(upload), afterInput: inField(<div><Input placeholder="A123456789" />{upload}</div>),
  }])),
  dropzoneChildren: { '欄位裡': inField(<FileUpload><p>拖曳照片到這裡</p><p>JPG 或 PNG</p></FileUpload>), '欄位外': render(<FileUpload><p>拖曳照片到這裡</p><p>JPG 或 PNG</p></FileUpload>) },
  table: inField(<DataTable data={[{ id: '1', ok: true }, { id: '2', ok: false }]} getRowId={(row) => row.id} maxHeight="none" rowActions={() => <Switch />} columns={[
    { accessorKey: 'ok', header: '已核准', meta: { type: 'boolean', width: 120 } },
    { id: 'memo', header: () => <Input />, meta: { width: 900 }, cell: () => <>
      <Input /><Select options={[{ value: 'a', label: '甲' }]} value="a" onChange={() => {}} /><Rating value={4} readOnly />{Object.values(CONTROLS)}{Object.values(TOGGLES).map((make) => make({}))}
      <Checkbox checked mode="view" /><FileUpload variant="button" buttonLabel="附上照片" /><FileUpload>把照片拖到這裡</FileUpload>
    </> },
  ]} />),
  list: inField(<SortableList items={['1', '2']} onReorder={() => {}} getItemName={(id) => id}>{['1', '2'].map((id) => <SortableListItem key={id} id={id} dragHandleLabel="拖曳" endContent={<>
    {TOGGLES.segmented({})}<FileUpload variant="button" buttonLabel="附上照片" /><Select options={[{ value: 'a', label: '甲' }]} value="a" onChange={() => {}} />
  </>}>第 {id} 關</SortableListItem>)}</SortableList>),
  toggles: Object.fromEntries(Object.entries(TOGGLES).map(([name, make]) => [name, {
    field: inField(make({})), label: inField(make({ 'aria-label': '自訂名稱' })), alone: render(make({})),
    labelledby: inField(<><span id="own">自訂標題</span>{make({ 'aria-labelledby': 'own' })}</>),
  }])),
}
`
const attrOf = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'u'))?.[1]
/** 帶指定角色的開標籤(原生元素沒有 role 屬性時,用 `attr` 改認它身上的標記);一個都沒有 = harness 沒畫出來(不讀成通過) */
function roleTags(html, role, where, attr = `role="${role}"`) {
  const tags = [...(html ?? '').matchAll(new RegExp(`<[a-z]+\\b[^>]*\\s${attr}[^>]*>`, 'gu'))].map((m) => m[0])
  if (!tags.length) throw new InstrumentError(`保證(六)的 ${where} 沒有渲染出 ${attr}`)
  return tags
}
/** 讀屏名稱:aria-labelledby 逐個 id 取(那個元素的 aria-label,沒有就取文字),否則自己的 aria-label */
function nameOf(html, tag) {
  const refs = attrOf(tag, 'aria-labelledby')
  if (!refs) return attrOf(tag, 'aria-label') ?? ''
  return refs.split(' ').map((id) => {
    const hit = [...html.matchAll(/<([a-z]+)\b[^>]*>/gu)].find((m) => attrOf(m[0], 'id') === id)
    if (!hit) return `〈找不到 ${id}〉`
    const inner = html.slice(hit.index + hit[0].length, html.indexOf(`</${hit[1]}>`, hit.index))
    return attrOf(hit[0], 'aria-label') ?? inner.replace(/<[^>]+>/gu, '').trim()
  }).join(' ')
}

/** 純函式:各格 HTML → 違反清單(空陣列 = 綠) */
export function controlAriaProblems(cases) {
  if (!cases) throw new InstrumentError('保證(六)harness 沒有渲染出任何 HTML')
  const problems = []
  const names = (html, role, want, where, attr) => {
    const got = roleTags(html, role, where, attr).map((tag) => nameOf(html, tag))
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`(六)${where} 的讀屏名稱應為 ${JSON.stringify(want)},實際 ${JSON.stringify(got)}`)
  }
  names(cases.plain.slider, 'slider', ['欄位 最小', '欄位 最大'], '範圍滑桿(Field 內)')
  names(cases.sliderOne, 'slider', ['欄位'], '單把手滑桿(Field 內)')
  names(cases.sliderAlone, 'slider', ['最小', '最大'], '範圍滑桿(沒有任何名稱)')
  names(cases.sliderThree, 'slider', ['第 1 個值，共 3 個', '第 2 個值，共 3 個', '第 3 個值，共 3 個'], '三把手滑桿')
  names(cases.sliderNamed, 'slider', ['價格 (1)', '價格 (2)'], '範圍滑桿(自帶 aria-label)')
  names(cases.disabled.rating, 'img', ['欄位 3 星，共 5 星'], '停用的評分')
  names(cases.ratingLoading, 'img', ['欄位 3 星，共 5 星'], '載入中的評分')
  names(cases.ratingLabelled, 'img', ['欄位 3 星，共 5 星'], '停用的評分(欄位裡又自帶 aria-label)')
  names(cases.ratingAlone, 'img', ['3 星，共 5 星'], '停用的評分(沒有任何名稱)')
  names(cases.ratingNamed, 'img', ['已超過評分期限，評分 3 星'], '停用的評分(自帶 aria-label)')
  names(cases.view.checkbox, 'img', ['欄位 是'], '純顯示的 Checkbox')
  names(cases.view.switch, 'img', ['欄位 否'], '純顯示的 Switch')
  names(cases.view.radio, 'group', ['欄位'], '純顯示的 RadioGroup')
  names(cases.viewEmptyRadio, 'group', ['欄位'], '純顯示、沒選的 RadioGroup')
  names(cases.viewNamed, 'img', ['已同意服務條款'], '純顯示的 Checkbox(自帶 aria-label)')
  names(cases.viewAlone, 'img', ['是'], '純顯示的 Checkbox(不在 Field)')

  for (const [name, [html, role]] of Object.entries(cases.owned)) names(html, role, ['自訂名稱'], `${name}(Field 內自帶 aria-label)`)

  // 上傳的觸發外觀:欄位標籤 + 自己的字;同一格前面還有輸入框(證號 + 附上照片)時,自己的字仍要念得到
  for (const [name, own, key, where] of [['按鈕', '附上照片', 'alone', '上傳'], ['拖放區', '把照片拖到這裡', 'alone', '上傳'], ['按鈕', '附上照片', 'afterInput', '輸入框旁的上傳']]) {
    names(cases.uploads[name][key], 'button', [`欄位 ${own}`], `${where}${name}`, 'data-file-upload-owner')
  }
  for (const [where, html] of Object.entries(cases.dropzoneChildren)) {
    const owner = roleTags(html, 'button', `${where}的拖放區`, 'data-file-upload-owner')[0]
    const inside = html.slice(html.indexOf(owner) + owner.length)
    if (!/^<input\b[^>]*>(?:<p>[^<]*<\/p>){2}<\/div>/u.test(inside)) problems.push(`(六)${where}拖放區的內容不是它的直接子元素(產品寫給直接子元素的樣式會套不到),實際 ${inside.slice(0, 120)}`)
  }

  // 放在 Field 裡的表格:沒有一個元素拿到這個 Field 的 id;沒有另外命名的控件,只有自己沒有字可念的那幾種接欄位標籤(兩列,每列一組)
  const table = cases.table.slice(cases.table.indexOf(roleTags(cases.table, 'table', '放在 Field 裡的表格')[0]))
  if (table.split('<input').length - 1 < 7) throw new InstrumentError('保證(六)的表格格子沒有畫出來')
  if (/<[a-z]+\b[^>]*\sid="f"/u.test(table)) problems.push('(六)放在 Field 裡的表格,裡面有元素拿到這個 Field 的 id')
  const inCells = (where, role, want, attr) => names(cases.table, role, want, `表格格子裡的${where}`, attr)
  inCells('下拉', 'combobox', ['欄位', '欄位'])
  inCells('滑桿與評分', 'slider', ['欄位 最小', '欄位 最大', '欄位', '欄位 最小', '欄位 最大', '欄位'])
  inCells('圖示值(內建勾選欄、唯讀評分、純顯示勾選)', 'img', ['是', '欄位 4', '是', '否', '欄位 4', '是'])
  inCells('上傳(念自己的字)', 'button', ['', '', '', ''], 'data-file-upload-owner')
  const groups = ['欄位', '欄位', '', '', '', ''] // 單選群組、勾選群組接;分段、三種籌碼不接
  inCells('群組', '(?:radiogroup|toolbar|group)', [...groups, ...groups])
  // 放在 Field 裡的排序清單:每一列的控件是那一列的(兩列,每列分段、上傳、下拉各一)
  names(cases.list, '(?:radiogroup|toolbar|group)', ['', ''], '排序清單列裡的分段')
  names(cases.list, 'button', ['', ''], '排序清單列裡的上傳(念自己的字)', 'data-file-upload-owner')
  names(cases.list, 'combobox', ['欄位', '欄位'], '排序清單列裡的下拉')

  for (const [name, html] of Object.entries(cases.toggles)) {
    const role = '(?:radiogroup|toolbar|group)' // Radix ToggleGroup 的角色隨版本與單選 / 多選不同
    names(html.field, role, ['欄位'], `${name}(Field 內)`)
    names(html.label, role, ['自訂名稱'], `${name}(自帶 aria-label)`)
    names(html.labelledby, role, ['自訂標題'], `${name}(自帶 aria-labelledby)`)
    names(html.alone, role, [''], `${name}(不在 Field)`)
  }

  // 選人欄位的唯讀 / 停用外框裡是頭像與人名,外框是帶名字的群組;沒有名字(表格格子)就不多一個沒名字的群組
  for (const [mode, html] of Object.entries(cases.people)) {
    names(html.field, 'group', ['欄位'], `選人欄位 ${mode}(Field 內)`)
    names(html.named, 'group', ['自訂名稱'], `選人欄位 ${mode}(自帶 aria-label)`)
    if (/role="group"/u.test(html.alone)) problems.push(`(六)選人欄位 ${mode}(沒有名字)多了一個沒名字的群組`)
  }
  // 日期區間:外框是帶欄位名稱的群組,說明與錯誤接在收焦點的兩顆端點鈕上
  names(cases.range.plain, 'group', ['欄位'], '日期區間(Field 內)')
  if (/role="group"/u.test(cases.range.alone)) problems.push('(六)日期區間(沒有名字)多了一個沒名字的群組')
  for (const [where, html, want] of [['日期區間', cases.range.plain, 'f-description'], ['出錯的日期區間', cases.range.error, 'f-description f-error']]) {
    const ends = html.match(/<button\b[^>]*data-range-end="[^>]*>/gu) ?? []
    if (ends.length !== 2) throw new InstrumentError(`保證(六)${where} 沒有畫出兩顆端點鈕`)
    for (const tag of ends) if (attrOf(tag, 'aria-describedby') !== want) problems.push(`(六)${where} 的端點鈕 aria-describedby 應為 ${want},實際 ${attrOf(tag, 'aria-describedby') ?? '未設定'}`)
  }

  // 同頁兩張表同一列同一欄都有錯:每一格指到自己那張表的訊息(訊息的 id 帶那張表自己的前綴、沒有空白)
  const errorOf = Object.fromEntries([...cases.cellErrors.matchAll(/<span\b([^>]*data-dt-cell-error[^>]*)>([^<]*)/gu)].map((m) => [attrOf(`<span ${m[1]}>`, 'id'), m[2]]))
  const pointed = (cases.cellErrors.match(/<div\b[^>]*aria-invalid="true"[^>]*>/gu) ?? []).map((tag) => errorOf[attrOf(tag, 'aria-describedby')] ?? '(指到不存在的)')
  if (pointed.join() !== '甲表的錯,乙表的錯') problems.push(`(六)同頁兩張表的格子錯誤指到 ${pointed.join('、') || '(沒有)'},應各指自己那張`)

  // 停用 = 離開 Tab;可用的仍要停得到(不得兩頭都是 -1 而綠)
  const tabbable = (html, where) => roleTags(html, 'slider', where).filter((tag) => attrOf(tag, 'tabindex') === '0').length
  if (tabbable(cases.plain.slider, '可用的滑桿') !== 2) problems.push('(六)可用的範圍滑桿兩顆把手應各佔一個 Tab 停留點')
  for (const [where, html] of [['Field 停用的滑桿', cases.disabled.slider], ['disabled 的滑桿', cases.sliderDisabled]]) {
    if (tabbable(html, where)) problems.push(`(六)${where} 的把手仍佔 Tab 停留點`)
  }

  // 帶角色的元素 × 支援的屬性;WAI-ARIA 1.2 不支援的要確定沒有掛(slider 沒有必填、group 沒有錯誤訊息與必填)
  const ERROR = { 'aria-describedby': 'f-description', 'aria-invalid': 'true', 'aria-errormessage': 'f-error' }
  const states = [
    ['滑桿', cases.error.slider, 'slider', { ...ERROR, 'aria-required': undefined }],
    ['評分', cases.error.rating, 'slider', { ...ERROR, 'aria-required': undefined }],
    ['Checkbox', cases.error.checkbox, 'checkbox', { ...ERROR, 'aria-required': 'true' }],
    ['Switch', cases.error.switch, 'switch', { ...ERROR, 'aria-required': 'true' }],
    ['RadioGroup', cases.error.radio, 'radiogroup', { ...ERROR, 'aria-required': 'true' }],
    ['CheckboxGroup', cases.error.group, 'group', { ...ERROR, 'aria-errormessage': undefined, 'aria-required': undefined }],
    ['CheckboxGroup 的選項', cases.error.group, 'checkbox', { ...ERROR, 'aria-required': undefined }],
    ['唯讀的 Checkbox', cases.readonlyError.checkbox, 'checkbox', { ...ERROR, 'aria-required': 'true' }],
    ['唯讀的 Switch', cases.readonlyError.switch, 'switch', { ...ERROR, 'aria-required': 'true' }],
    ['唯讀的 RadioGroup', cases.readonlyError.radio, 'group', { 'aria-describedby': 'f-description', 'aria-invalid': 'true' }],
    // 唯讀時換成一塊文字的控件,外殼跟可以改時接同一組;群組不准用必填,靠標籤的 `*`
    ...Object.entries(cases.readonlyBoxes).flatMap(([role, controls]) => Object.entries(controls).map(([name, html]) => [`唯讀的 ${name}`, html, role, { ...ERROR, 'aria-required': role === 'group' ? undefined : 'true' }])),
    ['日期區間的外框', cases.range.error, 'group', { 'aria-invalid': 'true', 'aria-describedby': undefined, 'aria-errormessage': undefined, 'aria-required': undefined }],
    ['唯讀的評分', cases.readonlyError.rating, 'img', { 'aria-describedby': 'f-description' }],
    ['停用的評分', cases.disabled.rating, 'img', { 'aria-describedby': 'f-description' }],
    ['自己是選項的選單項', cases.menuItem.option, 'option', { 'aria-selected': 'true' }],
    ['換成可打勾角色的選單項', cases.menuItem.checkable, 'menuitemcheckbox', { 'aria-selected': undefined, 'aria-checked': 'true', 'aria-disabled': 'true' }],
    ['巢在外層選單裡的選單項', cases.menuItem.nested, 'presentation', { 'aria-selected': undefined, 'aria-disabled': undefined }],
    ...[['slider', 'slider'], ['checkbox', 'checkbox'], ['switch', 'switch'], ['radio', 'radiogroup']].map(([key, role]) => [
      `沒出錯、非必填的 ${key}`, cases.plain[key], role, { 'aria-invalid': undefined, 'aria-errormessage': undefined, ...(key === 'radio' ? { 'aria-required': 'false' } : { 'aria-required': undefined }) }]),
  ]
  for (const [where, html, role, want] of states) for (const tag of roleTags(html, role, where)) for (const [name, value] of Object.entries(want)) {
    if (attrOf(tag, name) !== value) problems.push(`(六)${where} 的 ${name} 應為 ${value ?? '未設定'},實際 ${attrOf(tag, name) ?? '未設定'}`)
  }
  for (const [where, html, blocked] of [['可以點的評分停用時', cases.ratingAlone, true], ['唯讀的評分停用時', cases.ratingReadonlyDisabled, false]]) {
    const cursor = (attrOf(roleTags(html, 'img', where)[0], 'class') ?? '').split(' ').includes('cursor-not-allowed')
    if (cursor !== blocked) problems.push(`(六)${where}的游標應是${blocked ? '禁止符號' : '一般箭頭'}`)
  }
  const mixed = attrOf(roleTags(cases.mixed, 'checkbox', '唯讀半選')[0], 'aria-checked')
  if (mixed !== 'mixed') problems.push(`(六)唯讀半選的 aria-checked 應為 mixed,實際 ${mixed}`)
  return problems
}

async function renderedControlProblems(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: CONTROL_HARNESS, harnessName: 'field-control-aria-harness.tsx', mutate })
  delete globalThis.__fieldControls
  try { new Function(code)() } catch (error) { throw new InstrumentError(`保證(六)harness 執行失敗:${String(error?.message ?? error).split('\n')[0]}`) }
  return controlAriaProblems(globalThis.__fieldControls)
}
const controlMutant = (file, pattern, to) => () => mutantFor(SOURCE_ROOT, file, (src) => replaceOnce(src, pattern, to))
/** [修前的寫法, 突變, 必須**剛好**紅在這些格(多紅少紅都不算)] */
const CONTROL_MUTANTS = [
  ['沒有名稱時明寫 aria-label={undefined},蓋掉把手名稱', controlMutant('components/Slider/slider.tsx', /return \{ 'aria-label': ownName \}/u, "return { 'aria-label': undefined }"),
    ['範圍滑桿(沒有任何名稱)', '三把手滑桿']],
  ['Field 內兩顆把手都只指欄位標籤', controlMutant('components/Slider/slider.tsx', /'aria-labelledby': `\$\{fieldLabelId\} \$\{id\}`/u, "'aria-labelledby': fieldLabelId"), ['範圍滑桿(Field 內)', '表格格子裡的滑桿與評分']],
  ['把手一律 tabIndex 0(停用也停 Tab)', controlMutant('components/Slider/slider.tsx', /\{\.\.\.thumbNameProps\(i\)\}\n/u, '{...thumbNameProps(i)}\n          tabIndex={0}\n'),
    ['Field 停用的滑桿', 'disabled 的滑桿']],
  ['滑桿不接說明', controlMutant('components/Slider/slider.tsx', / +aria-describedby=\{fieldCtx\?\.descriptionId\}\n/u, ''), ['滑桿 的 aria-describedby']],
  ['唯讀外殼只有名稱,不接說明、錯誤、必填', controlMutant('components/Field/field-wrapper.tsx', /    \.\.\.name\.aria,\n/u, ''),
    ['Select', 'Combobox', 'DatePicker', 'DatePickerRange', 'TimePicker', 'NumberInput'].flatMap((name) => ['aria-describedby', 'aria-invalid', 'aria-errormessage', 'aria-required'].map((attr) => `唯讀的 ${name} 的 ${attr}`))],
  ['可以點的 / 停用的評分不接說明', controlMutant('components/Rating/rating.tsx', /(\{\.\.\.nameProps\}\n) +aria-describedby=\{fieldCtx\?\.descriptionId\}\n/u, '$1'), ['評分 的 aria-describedby', '停用的評分 的 aria-describedby']],
  ['停用 / 載入的評分只指欄位標籤', controlMutant('components/Rating/rating.tsx', /const nameProps = isInteractive\n/u, 'const nameProps = true\n'),
    ['停用的評分 的讀屏名稱', '停用的評分(欄位裡又自帶 aria-label)', '載入中的評分', '停用的評分(沒有任何名稱)']],
  ['欄位裡的停用評分被自帶的 aria-label 蓋掉分數', controlMutant('components/Rating/rating.tsx', / +\{\.\.\.\(!isInteractive && fieldCtx\?\.labelId \? [^\n]+\n/u, ''), ['停用的評分(欄位裡又自帶 aria-label) 的讀屏名稱']],
  ['唯讀的評分停用時也掛禁止符號', controlMutant('components/Rating/rating.tsx', /'opacity-disabled pointer-events-none'/u, "'opacity-disabled cursor-not-allowed'"), ['唯讀的評分停用時的游標']],
  ['可以點的評分停用時沒有禁止符號', controlMutant('components/Rating/rating.tsx', /opacity-disabled cursor-not-allowed \[&>\*\]/u, 'opacity-disabled [&>*]'), ['可以點的評分停用時的游標']],
  ['選單項換成別的角色照樣帶 aria-selected', controlMutant('components/Menu/menu-item.tsx', /const isOption = [^\n]+/u, 'const isOption = !isPresentation'), ['換成可打勾角色的選單項 的 aria-selected']],
  ['選單項自己是選項時不帶 aria-selected', controlMutant('components/Menu/menu-item.tsx', /const isOption = [^\n]+/u, 'const isOption = false'), ['自己是選項的選單項 的 aria-selected']],
  ['Checkbox 不接錯誤與必填', controlMutant('components/Checkbox/checkbox.tsx', /const stateAria = fieldStateAria\([^\n]+/u, 'const stateAria = {}'),
    ['Checkbox 的 aria-invalid', 'Checkbox 的 aria-errormessage', 'Checkbox 的 aria-required', 'CheckboxGroup 的選項 的 aria-invalid', 'CheckboxGroup 的選項 的 aria-errormessage',
      '唯讀的 Checkbox 的 aria-invalid', '唯讀的 Checkbox 的 aria-errormessage', '唯讀的 Checkbox 的 aria-required']],
  ['群組裡每個選項都標必填', controlMutant('components/Checkbox/checkbox.tsx', /, !insideGroup && fieldCtx\?\.required\)/u, ')'), ['CheckboxGroup 的選項 的 aria-required']],
  ['Switch 不接錯誤與必填', controlMutant('components/Switch/switch.tsx', /const stateAria = fieldStateAria\([^\n]+/u, 'const stateAria = {}'),
    ['Switch 的 aria-invalid', 'Switch 的 aria-errormessage', 'Switch 的 aria-required',
      '唯讀的 Switch 的 aria-invalid', '唯讀的 Switch 的 aria-errormessage', '唯讀的 Switch 的 aria-required']],
  ['RadioGroup 不接錯誤訊息', controlMutant('components/RadioGroup/radio-group.tsx', /\{\.\.\.fieldStateAria\(fieldCtx\)\}/u, `$& {...{ 'aria-errormessage': undefined }}`), ['RadioGroup 的 aria-errormessage']],
  ['RadioGroup 必填照 Radix 預設的 false', controlMutant('components/RadioGroup/radio-group.tsx', /\{\.\.\.fieldStateAria\(fieldCtx\)\}/u, '{...fieldStateAria(fieldCtx, false)}'), ['RadioGroup 的 aria-required']],
  ['純顯示的 Checkbox 只念是 / 否', controlMutant('components/Checkbox/checkbox.tsx', /fieldLabelId: shouldSuppressLabel \? ownFieldLabelId : null/u, 'fieldLabelId: null'), ['純顯示的 Checkbox 的']],
  ['純顯示的 Switch 只念是 / 否', controlMutant('components/Switch/switch.tsx', /fieldLabelId: insideField \? ownFieldLabelId : null/u, 'fieldLabelId: null'), ['純顯示的 Switch 的']],
  ['純顯示的 RadioGroup 沒有名稱', () => mutantFor(SOURCE_ROOT, 'components/RadioGroup/radio-group.tsx', (src) => {
    const out = src.replaceAll('<div aria-labelledby={labelledBy} {...restDomProps}', '<div {...restDomProps}')
    if (out === src) throw new InstrumentError('突變錨點對不到:RadioGroup 純顯示分支的 aria-labelledby')
    return out
  }), ['純顯示的 RadioGroup', '純顯示、沒選的 RadioGroup']],
  ...[['SegmentedControl', 'components/SegmentedControl/segmented-control.tsx', ['segmented']], ['ChipGroup', 'components/Chip/chip.tsx', ['chip-wrap', 'chip-scroll', 'chip-menu']]].flatMap(([name, file, keys]) => [
    [`${name} 不接欄位標籤`, controlMutant(file, /const fieldLabelId = useOwnFieldLabelId\(\)/u, 'const fieldLabelId = undefined'), keys.map((key) => `${key}(Field 內)`)],
    [`${name} 的欄位標籤蓋掉自帶的 aria-label`, controlMutant(file, /\((?:props|rest)\['aria-label'\] \? undefined : fieldLabelId\)/u, 'fieldLabelId'), keys.map((key) => `${key}(自帶 aria-label)`)],
    [`${name} 的欄位標籤蓋掉自帶的 aria-labelledby`, controlMutant(file, /(?:props|rest)\['aria-labelledby'\] \?\? \(/u, '('), keys.map((key) => `${key}(自帶 aria-labelledby)`)],
  ]),
  ['上傳按鈕用 Field 的 id 指自己的字(前面有輸入框時指到輸入框)', controlMutant('components/FileUpload/file-upload.tsx', /\$\{isButton \? ownTextId : triggerId\}/u, '${triggerId}'), ['輸入框旁的上傳按鈕']],
  ['拖放區的名稱只有欄位標籤', controlMutant('components/FileUpload/file-upload.tsx', / \$\{isButton \? ownTextId : triggerId\}/u, "${isButton ? ' ' + ownTextId : ''}"), ['上傳拖放區 的讀屏名稱']],
  ['拖放區替產品的內容多包一層', controlMutant('components/FileUpload/file-upload.tsx', /children \?\? \(\n/u, "(children == null ? null : <div className=\"contents\">{children}</div>) ?? (\n"), ['欄位裡拖放區的內容', '欄位外拖放區的內容']],
  ['放在 Field 裡的表格沒有記號', controlMutant('components/DataTable/data-table.tsx', /<FieldInnerLayerProvider table>\{content\}<\/FieldInnerLayerProvider>/u, '{content}'),
    ['放在 Field 裡的表格,裡面有元素拿到', '表格格子裡的圖示值', '表格格子裡的上傳', '表格格子裡的群組']],
  ['排序清單的列沒有記號', controlMutant('components/SortableList/sortable-list.tsx', /<FieldInnerLayerProvider>\{children\}<\/FieldInnerLayerProvider>/u, '{children}'), ['排序清單列裡的分段', '排序清單列裡的上傳']],
  ['表格格子與排序清單列裡沒命名的下拉與日期不念欄位標籤', controlMutant('components/Field/field-context.ts', /\(own\.ariaLabel \? undefined : ctx\?\.labelId\)/u, '(own.ariaLabel ? undefined : layer ? undefined : ctx?.labelId)'), ['表格格子裡的下拉', '排序清單列裡的下拉']],
  ['表格格子與排序清單列裡的上傳照接欄位標籤', controlMutant('components/FileUpload/file-upload.tsx', /const ownFieldLabelId = useOwnFieldLabelId\(\)/u, 'const ownFieldLabelId = fieldCtx?.labelId'), ['表格格子裡的上傳', '排序清單列裡的上傳']],
  ['評分的欄位標籤蓋掉自帶的 aria-label', controlMutant('components/Rating/rating.tsx', /props\['aria-label'\] \? undefined : fieldCtx\?\.labelId/u, 'fieldCtx?.labelId'), ['評分(Field 內自帶 aria-label)']],
  ['RadioGroup 的欄位標籤蓋掉自帶的 aria-label', controlMutant('components/RadioGroup/radio-group.tsx', /\(props\['aria-label'\] \? undefined : fieldCtx\?\.labelId\)/u, 'fieldCtx?.labelId'),
    ['RadioGroup(Field 內自帶 aria-label)', '唯讀的 RadioGroup(Field 內自帶 aria-label)']],
  ['CheckboxGroup 的欄位標籤蓋掉自帶的 aria-label', controlMutant('components/Checkbox/checkbox-group.tsx', /props\['aria-label'\] \? undefined : fieldCtx\?\.labelId/u, 'fieldCtx?.labelId'), ['CheckboxGroup(Field 內自帶 aria-label)']],
  ['唯讀 Checkbox 的欄位標籤蓋掉自帶的 aria-label', controlMutant('components/Checkbox/checkbox.tsx', /'aria-labelledby': identity\.labelledBy/u, `'aria-labelledby': fieldCtx?.labelId`), ['唯讀的 Checkbox(Field 內自帶 aria-label)']],
  ['唯讀 Switch 的欄位標籤蓋掉自帶的 aria-label', controlMutant('components/Switch/switch.tsx', /'aria-labelledby': identity\.labelledBy/u, `'aria-labelledby': fieldCtx?.labelId`), ['唯讀的 Switch(Field 內自帶 aria-label)']],
  ['選人欄位的唯讀 / 停用外框沒接欄位標籤', controlMutant('components/PeoplePicker/people-picker.tsx', / +aria-labelledby=\{labelledBy\}\n/u, ''), ['選人欄位 readonly(Field 內)', '選人欄位 disabled(Field 內)']],
  ['選人欄位沒有名字也掛群組', controlMutant('components/PeoplePicker/people-picker.tsx', /role=\{ariaLabel \|\| labelledBy \? 'group' : undefined\}/u, 'role="group"'), ['選人欄位 readonly(沒有名字)', '選人欄位 disabled(沒有名字)']],
  ['日期區間的說明與錯誤不接在端點鈕上', controlMutant('components/DatePicker/date-picker.tsx', /const endDescribedBy = [^\n]+/u, 'const endDescribedBy = undefined'), ['日期區間 的端點鈕', '出錯的日期區間 的端點鈕']],
  ['日期區間的端點鈕不念錯誤', controlMutant('components/DatePicker/date-picker.tsx', /, error && \(ariaErrorMessageProp \?\? fieldCtx\?\.errorId\)\]/u, ']'), ['出錯的日期區間 的端點鈕']],
  ['日期區間沒有名字也掛群組', controlMutant('components/DatePicker/date-picker.tsx', /role=\{props\['aria-label'\] \|\| labelledBy \? 'group' : undefined\}/u, 'role="group"'), ['日期區間(沒有名字)']],
  ['日期區間的外框照舊掛必填', controlMutant('components/DatePicker/date-picker.tsx', /( +)role=\{props\['aria-label'\] \|\| labelledBy \? 'group' : undefined\}\n +aria-labelledby=\{labelledBy\}\n/u, '$&$1aria-required={fieldCtx?.required || undefined}\n'), ['日期區間的外框 的 aria-required']],
  ['格子錯誤訊息的 id 沒帶這張表的前綴', controlMutant('components/DataTable/data-table.tsx', /`\$\{base\}err-/u, '`cell-err-'), ['同頁兩張表的格子錯誤']],
  ['唯讀半選輸出成否', controlMutant('components/SelectionControl/boolean-value.tsx', /'aria-checked': checked === 'indeterminate' \? 'mixed' : checked/u, `'aria-checked': checked === true`), ['唯讀半選']],
]

const FIELD_TSX = 'components/Field/field.tsx'
const ACTION_CLASS_LINE = /'inline-flex shrink-0 whitespace-nowrap font-medium rounded-md select-none'/u
/** 保證(三)的突變:每一個都必須剛好讓「它負責的那一條」紅 */
const ACTION_MUTANTS = [
  ['動作塞回 <label> 裡(split 不看次要動作)', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, SPLIT_LINE, 'const split = showInfo && !isViewMode')), '可被標籤的元素'],
  ['拿掉 whitespace-nowrap', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, ACTION_CLASS_LINE, "'inline-flex shrink-0 font-medium rounded-md select-none'")), 'whitespace-nowrap'],
  ['動作加上下內距', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, ACTION_CLASS_LINE, "'inline-flex shrink-0 whitespace-nowrap font-medium rounded-md select-none py-1'")), '撐高標籤行'],
  ['停用不跟 Field', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, /const disabled = Boolean\(disabledProp\) \|\| \(ctx\?\.disabled \?\? false\)/u, 'const disabled = Boolean(disabledProp)')), '沒有跟著停用'],
  ['沒有 FieldLabel 照畫(標籤行以外的位置)', () => mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, /\{labelArea\}\n(\s*)\{isHorizontal /u, '{labelArea}\n$1{labelNodes.length === 0 && labelActionNodes}\n$1{isHorizontal ')), '沒有 FieldLabel'],
]
const SCAN_ROOTS = ['packages/design-system/src', 'apps']
/** 讀欄位狀態、但本身不是欄位控件的元件;其餘都要在上面任一份量測頁裡 */
const NOT_A_CONTROL = { Avatar: '只讀欄位有沒有停用,跟著變淡', Calendar: '事件詳情只把錯誤交給外層欄位畫', InlineEdit: '裡面放的是別的控件,這一層只讀尺寸、方向與空值寫法' }
/** 純函式:讀欄位狀態的元件夾 → 沒有量測頁的、過期的例外 */
export function unmeasuredControls(folders, harness = [LABEL_HARNESS, ACTION_HARNESS, SHELL_HARNESS, BARE_HARNESS, CONTROL_HARNESS].join('\n')) {
  const measured = (name) => harness.includes(`/components/${name}/`)
  return [
    ...folders.filter((name) => !measured(name) && !(name in NOT_A_CONTROL)).map((name) => `${name} 讀了欄位狀態,卻沒有在任何一份量測頁裡 —— 加進 SHELL_CONTROLS 或 CONTROL_HARNESS;不是欄位控件的寫進 NOT_A_CONTROL`),
    ...Object.keys(NOT_A_CONTROL).filter((name) => measured(name) || !folders.includes(name)).map((name) => `NOT_A_CONTROL 的 ${name} 過期(已經在量測頁裡,或不再讀欄位狀態)`),
  ]
}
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

// ── 保證(七):裸用 SelectionItem 要接 htmlFor ──
/** 已知還沒接的檔 → 處數。PASS 那一行照樣印出來;多一處或少一處都紅(修好就要從這裡拿掉),不能悄悄長大 */
const UNBOUND_PENDING = {}
/** @returns {{line:number, text:string}[]} `<SelectionItem …>` 開標籤沒給 htmlFor 的地方 */
export function findUnboundSelectionItems(source) {
  const out = []
  for (const m of source.matchAll(/<SelectionItem(?=\s)/gu)) {
    const lineStart = source.lastIndexOf('\n', m.index) + 1
    if (/^\s*(?:\/\/|\*|\/\*)|\/\/ /u.test(source.slice(lineStart, m.index))) continue // 註解裡的示意
    let depth = 0
    let end = m.index
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1
      else if (source[end] === '}') depth -= 1
      else if (source[end] === '>' && depth === 0) break
    }
    // 只看這個標籤自己的屬性:巢狀的 {…} 先挖掉,control 裡別的元素帶 htmlFor 不算
    let own = source.slice(m.index, end)
    for (let next = own.replace(/\{[^{}]*\}/gu, '""'); next !== own; next = own.replace(/\{[^{}]*\}/gu, '""')) own = next
    if (!/\shtmlFor=/u.test(own)) out.push({ line: source.slice(0, m.index).split('\n').length, text: '<SelectionItem> 沒給 htmlFor' })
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
    ['(七)裸用 SelectionItem 沒接 htmlFor 必紅', findUnboundSelectionItems('<SelectionItem\n  control={<Checkbox aria-label="選取張美真" />}\n  label="張美真"\n/>').length === 1],
    ['(七)只有 control 裡面的元素帶 htmlFor 也必紅', findUnboundSelectionItems('<SelectionItem control={<label htmlFor="a" />} label="張美真" />').length === 1],
    ['(七)接了 htmlFor 的與註解不得誤報', findUnboundSelectionItems('// 形狀 2:<SelectionItem control={x} label>\n<SelectionItem control={<Checkbox id={id} />} htmlFor={id} label="張美真" />').length === 0],
  ]
  // 保證(二)的對照組:突變(ⓘ 住回 label 裡)必紅、現行必綠;純函式的合成樣本各紅一面
  try {
    const mutate = mutantInfoInsideLabel()
    const mutantProblems = await renderedLabelProblems(mutate)
    mutate.assertApplied()
    const sharedId = mutantFor(SOURCE_ROOT, FIELD_TSX, (src) => replaceOnce(src, /\(unnamed\+\+ \? [^\n]+ : defaultDescriptionId\)/u, '(unnamed++, defaultDescriptionId)'))
    const sharedIdProblems = await renderedLabelProblems(sharedId)
    sharedId.assertApplied()
    const currentProblems = await renderedLabelProblems()
    results.push(
      ['(四)沒給 id 的兩段說明掛同一個 id 必紅', sharedIdProblems.length > 0 && sharedIdProblems.every((p) => p.startsWith('(四)two '))],
      ['(二)ⓘ 住回 <label> 裡(2026-11-26 前的結構)必紅', mutantProblems.some((p) => p.includes('<button>')) && mutantProblems.some((p) => p.includes('說明文字'))],
      ['新的欄位控件沒進量測頁 → 點名;現有的不點名', unmeasuredControls(['Input', 'Avatar', 'Calendar', 'InlineEdit', 'ColorField']).join().startsWith('ColorField ') && unmeasuredControls(['Input', 'Avatar', 'Calendar', 'InlineEdit']).length === 0],
      ['NOT_A_CONTROL 過期 → 點名', unmeasuredControls(['Input', 'Avatar', 'Calendar']).join().includes('InlineEdit')],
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
    // 保證(八)的對照組:現行必綠;拿掉就地補的那一份,帶提示的每一種都要紅在自己那一格,而且只紅在(八)
    const bareMutate = mutantNoFallbackProvider()
    const bareMutant = await renderedBareProblems(bareMutate)
    bareMutate.assertApplied()
    const bareCurrent = await renderedBareProblems()
    for (const p of bareCurrent) console.error(`   現行:${p}`)
    // 輸入框的編輯、唯讀、停用(BL-1407)、單人欄位的唯讀、停用(BL-1433)、日期區間的編輯、唯讀、停用(BL-1432)、單選的編輯(BL-1450)量到值放不下才掛提示,第一次畫沒有 —— 又變成每一個都包一層時,下面那一條會紅;純顯示的那段字照舊一直有(單選的唯讀、停用也是)
    const bareExpected = ['Input view', 'Select view', 'Combobox edit', 'PeoplePicker view', 'PeoplePickerMultiple edit', 'IconButton edit', 'DatePickerRangeFilled view']
    const bareInput = bareMutant.filter((p) => /^\(八\)(?:(?:Input|DatePickerRangeFilled) (?:edit|readonly|disabled)|PeoplePicker (?:readonly|disabled)|Select edit):/u.test(p))
    for (const p of bareInput) console.error(`   突變下不該紅的格:${p}`)
    const bareMissed = bareExpected.filter((key) => !bareMutant.some((p) => p.startsWith(`(八)${key}:`) && p.includes('丟錯')))
    if (bareMissed.length) console.error(`   突變下沒紅的格:${bareMissed.join(' / ')}`)
    results.push(
      ['(八)現行原始碼必綠', bareCurrent.length === 0],
      [`(八)突變「沒有 Provider 就讓 Radix 丟錯」必紅在 ${bareExpected.join(' / ')}`, bareMissed.length === 0],
      ['(八)同一個突變,輸入框與日期區間的編輯、唯讀、停用、單人欄位的唯讀、停用、單選的編輯不紅(第一次畫沒有掛提示)', bareInput.length === 0],
    )
    const controlCurrent = await renderedControlProblems()
    for (const p of controlCurrent) console.error(`   現行:${p}`)
    results.push(['(六)現行原始碼必綠', controlCurrent.length === 0])
    for (const [name, make, expect] of CONTROL_MUTANTS) {
      const mutate = make()
      const problems = await renderedControlProblems(mutate)
      mutate.assertApplied()
      const pass = expect.every((e) => problems.some((p) => p.startsWith(`(六)${e}`))) && problems.every((p) => expect.some((e) => p.startsWith(`(六)${e}`)))
      if (!pass) for (const p of problems) console.error(`   ${name}:${p}`)
      results.push([`(六)突變「${name}」剛好紅在「${expect.join(' / ')}」`, pass])
    }
  } catch (error) {
    if (error instanceof InstrumentError) { console.error(`INSTRUMENT-FAIL field-label-binding(二/三/四/五/六/八):${error.message}`); process.exit(2) }
    throw error
  }
  let ok = true
  for (const [name, pass] of results) { if (!pass) ok = false; console.log(`${pass ? '✓' : '✗'} selftest:${name}`) }
  console.log(ok ? '✓ selftest:壞的抓得到、好的不誤報' : '✗ selftest 不符')
  process.exit(ok ? 0 : 1)
}

const files = sourceFiles(SCAN_ROOTS, /\.tsx$/, { inside: ['components', 'patterns'], skip: ['dist', '.*'] })

const violations = []
const unbound = []
const fieldReaders = new Set()
for (const rel of files) {
  const source = readFileSync(join(ROOT, rel), 'utf8')
  if (!rel.includes('.stories.') && /\b(?:useFieldContext|useFieldState|useResolvedField(?:Mode|Disabled))\(/.test(maskComments(source, { path: rel }))) fieldReaders.add(/\/components\/([^/]+)\//.exec(rel)?.[1] ?? rel)
  for (const hit of findFieldLabelBindingViolations(source)) violations.push(`${rel}:${hit.line}  ${hit.text}`)
  const hits = findUnboundSelectionItems(source)
  const pending = UNBOUND_PENDING[rel] ?? 0
  if (hits.length === pending) continue
  if (hits.length < pending) unbound.push(`${rel}  登記 ${pending} 處、實際剩 ${hits.length} 處:更新本檔的 UNBOUND_PENDING`)
  else for (const hit of hits) unbound.push(`${rel}:${hit.line}  ${hit.text}`)
}

let labelProblems
let actionProblems
try {
  labelProblems = [...unmeasuredControls([...fieldReaders]), ...await renderedLabelProblems(), ...await renderedShellProblems(), ...await renderedBareProblems(), ...await renderedControlProblems()]
  actionProblems = await renderedLabelActionProblems()
} catch (error) {
  if (error instanceof InstrumentError) { console.error(`INSTRUMENT-FAIL field-label-binding(二/三/四/五/六/八):${error.message}`); process.exit(2) }
  throw error
}

if (violations.length || unbound.length || labelProblems.length || actionProblems.length) {
  if (unbound.length) {
    console.error(`❌ 直接用 <SelectionItem> 沒接標籤,點名字沒有反應(${unbound.length} 處):`)
    for (const v of unbound) console.error(`   - ${v}`)
    console.error('   正解:改用 <Checkbox label> / <RadioGroupItem label>(自動接好),或把 htmlFor 接到控件的 id。')
  }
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
    console.error(`❌ 欄位的標籤或讀屏關聯不合規(${labelProblems.length} 條;(六)在該控件自己的檔,(八)在 packages/design-system/src/components/Tooltip/tooltip.tsx,其餘在 packages/design-system/src/components/Field/field.tsx):`)
    for (const p of labelProblems) console.error(`   - ${p}`)
    console.error('   見 field.spec.md「FieldLabel `info` icon」與「驗證與 aria 屬性」;(八)見 tooltip.spec.md「邊界狀態」。')
  }
  process.exit(1)
}
console.log(`✅ field-label-binding-invariant PASS(掃 ${files.length} 個 .tsx;Field 內的控件都沒有自帶 id;<FieldLabel info> 的 <label> 裡沒有可被標籤的元素、不含說明文字，說明與錯誤 id 接線正確;唯讀 / 停用外殼照樣帶 Field 的 id;選取類 / 滑桿類控件的讀屏名稱、說明、錯誤、必填齊全;直接用的 <SelectionItem> 都接了 htmlFor(${Object.entries(UNBOUND_PENDING).map(([f, n]) => `已知未接 ${n} 處:${f}`).join('、') || '沒有例外'});<FieldLabelAction> 在標籤行、不在 <label> 裡、單行無內距、停用跟 Field、沒有標籤不畫;外層沒包 TooltipProvider 的 ${Object.keys(BARE_CONTROLS).length} 種控件 × ${BARE_STATES.length} 種狀態都畫得出來、內容跟有包的相同)`)
// 明寫結束碼:harness 在本程序裡渲染(new Function),React 19(範圍內最新依賴的樹,CI verify-browser-range-latest)的 react-dom/server
// 留著事件迴圈裡的東西,印完 PASS 程序不結束 —— 2026-12-03 本機實測 field-label-binding 在那棵樹上掛 20 分以上(BL-214 (C))。
process.exit(0)
