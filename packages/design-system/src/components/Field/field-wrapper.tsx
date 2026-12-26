// @internal — DS-internal 單元(Field 家族 chrome 基底,consumer 用 Field/Input 等 wrapper 不直用);本檔不由 index.ts 直接 re-export。唯一公開的是 fieldChromeVariants,經 field.tsx 轉出進根出口(2026-12-01,BL-149),其餘出口不進 npm public surface。
import type { CSSProperties, HTMLAttributes, MouseEvent as ReactMouseEvent } from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { isOwnPointerTarget, keepFocusOnPointerPress, pressLandedInDom } from '@/design-system/lib/pointer-press'
import { installReadonlyPointerFocusGuard } from '@/design-system/lib/pointer-focus-guard'
import type { FieldWidth, SizingMode } from './field-types'

// 唯讀欄位「滑鼠點不畫焦點、鍵盤進來才畫」的判斷(lib/pointer-focus-guard.ts 檔尾)—— 所有 Field 控件都載入本檔,在這裡裝一次,元件端零接線。
installReadonlyPointerFocusGuard()

// ── Field Wrapper Styles ────────────────────────────────────────────────────
// 所有 Field 元件共用的 input wrapper 樣式。
//
// 4 種模式(2026-05-05 expand;2026-07-16 round16 `display`→`view` 更名 + Model A):
//   edit     — bg-surface, border, hover/focus 回饋(可編輯 input)
//   view     — 純展示值(非表單);edit 幾何減 chrome 與左內距(透明 bg/border,保留高度、上下內距與右側,
//              **左內距與左邊框歸 0 → 值齊標籤**,C1 甲 2026-10-21)。InlineEdit 的 read↔edit 零跳由它外包的
//              fieldViewGeometry 補位。上下保留、左右 0。
//   readonly — bg-readonly(neutral-2), 無邊框, 文字正常色(input chrome 但鎖定;token 獨立於 disabled)
//   disabled — bg-disabled(neutral-2), 無邊框, 文字灰化
//
// 2 種視覺外殼(variant;2026-07-09 `bare` 退役後):
//   default — 完整 chrome(form input 場景);view×default = edit 幾何減 chrome 與左內距(留 py 與右側)
//   naked   — cell-as-input substrate(DataTable);**edit×naked 自畫 border-based state machine**
//              (border-border → hover:border-border-hover → 「focus-within:border-primary」 → error 紅框);
//              view×naked = bare(host TD 給 padding;只留上下透明框)。**view×default ≠ view×naked**(不 collapse)。兩態的字都在格子左右緣往內 --table-cell-px(= 表頭字,2026-11-25)。
//              (2026-07-16 cell disabled 態廢除 → readonly×naked/disabled×naked 死格已移除)
//
// 高度:固定 h = field-height token(rem),與 Button 共用同一組 token。

/**
 * Field 家族「default 外框」互動 SSOT(mode × error → bg / border / hover / focus / ring)。
 * 三個宿主共用同一份 compoundVariants:單行 wrapper(fieldWrapperStyles)、多行 Textarea(textareaVariants)、
 * 複合輸入盒(AgentPromptInput 等經 `fieldChromeVariants(...)` 消費)。任何新的「像欄位的容器」一律消費
 * `fieldChromeVariants`,禁自刻 border/hover/focus 字串(2026-09-02 user 抓 AgentPromptInput 與 Textarea 互動不同)。
 * **readonly 的焦點指示**:**長相**跟編輯態同一種 —— 欄位邊框轉主色 1px(2026-09-10 user 原話,逐字:
 *「為何不是模擬 field control focus 的樣式？field control focus應該是 1px的 border？」);**什麼時候畫**與編輯態不同 ——
 * **滑鼠點不變,鍵盤進來才畫**(2026-11-11 user,逐字:「確認 polaris真的就是這樣的話那就照你建議」;Shopify Polaris 現行
 * `s-text-field` 唯讀滑鼠點 0 變化、Tab 才出藍環,它自己有唯讀專屬的 `.input-wrapper.read-only:has(input:focus, textarea:focus)
 * { box-shadow: none; }` —— https://shopify.dev/docs/api/app-home/latest/web-components/forms/text-field 官方範例「Store URL」實機讀
 * 「shadow root」樣式)。唯讀的靜止外框是一條 `--field-border-width`(1px)透明邊框(盒子在、只是看不見),轉主色不會有位移。
 * 判斷「這次焦點是不是滑鼠給的」= 瀏覽器 `:focus-visible` + `lib/pointer-focus-guard.ts` 的 `data-pointer-focus`(唯讀文字框滑鼠點
 * 瀏覽器也判成立,只有那一個差異由 guard 補);規則 owner = `ds-canonical/references/focus-canonical.md` 規則二「唯讀的 Field 控件」列。
 * 歷程:2026-09-07 的 `ring-*` idiom 隨 R1/R2 退役,0cad81e8 刪掉時沒補替代品 → readonly 一度**零指示**(WCAG 2.4.7);
 * 2026-09-10 上午先補成全域外描邊,同日下午依上面那句改成邊框轉色,觸發條件順帶寫成 `focus-within`(滑鼠鍵盤都亮 —— AI 推導,
 * 不是 user 原話);2026-11-11 依上面那句改成只認鍵盤。
 */
export type FieldChromeHost =
  /** 宿主是包住可聚焦控件的 wrapper(單行 Field wrapper / 複合輸入盒):readonly 邊框只認**自己**或**裡面的文字框**的鍵盤焦點
   * (`focus-visible:` + `has-[:is(input,textarea):focus-visible]`,都排除 `data-pointer-focus`);裡面其他自己會畫框的東西(連結、頭像)
   * 聚焦時外框不亮 —— 一個 tab stop 一個指示器。欄位自己的浮層開著時維持**聚焦**的框(`data-[field-open]`,見下方 error:false / error:true 兩條)。 */
  | 'wrapper'
  /** 宿主本身就是可聚焦控件(`<textarea>`):readonly 邊框用 `focus-visible:`(排除 `data-pointer-focus`),無 overlay 開啟態。
   * 底色用 `bg-scroller-*`(畫成底圖、`background-color` 留透明;tokens/color/semantic.css):這個元素自己會捲,而自動隱藏的捲軸(macOS 預設)滑塊要黑要白,Chromium 看的是**會捲的那個元素自己的**
   * `background-color` —— 不是全透明就只看亮度、不管透明度(`third_party/blink/renderer/core/scroll/scrollable_area.cc`
   * `RecalculateOverlayScrollbarColorScheme`)。深色的 `--surface` / `--bg-readonly` / `--bg-disabled` 都是半透明白,會被當成淺底、畫出黑滑塊;
   * 底圖不算,瀏覽器改看 `color-scheme` → 深色白滑塊、淺色照舊(淺色的 `--surface` 不透明,`bg-scroller-surface` 照舊是底色)。畫面顏色不變。外框宿主自己不捲,照舊用底色。
   * 防線:scripts/gates/browser/color-scheme-invariant.mjs C4。 */
  | 'control'

/**
 * 依宿主型別產出 default 外框 compounds。字串原與 2026-09-02 前各宿主自寫的版本逐字相同;
 * 2026-09-25 起「開啟中」那條依 error 分流(見下方 error:false / error:true 兩條),不再逐字相同。
 */
export function fieldDefaultChromeCompounds(host: FieldChromeHost) {
  const wrapper = host === 'wrapper'
  return [
    {
      mode: 'edit' as const,
      variant: 'default' as const,
      // 框寬一律讀 --field-border-width(tokens/uiSize/uiSize.css;欄位家族不寫裸 `border`,閘 scripts/gates/browser/reading-context-invariant.mjs 靜態段)。framed-control = 看得見框的控件的記號、沒有樣式(BL-082 C2 / C3):edit / readonly / disabled 三態都帶,view 與 naked 不帶;貼內容的小容器那一邊直接碰到它時容器自己給 loose(規則與誰帶記號只住 tokens/layoutSpace/layoutSpace.spec.md「元件角色」的「看得見框的控件的記號」;選擇器在 layoutSpace.css top- / bottom-framed-control)
      className: [
        'framed-control',
        wrapper ? 'bg-surface' : 'bg-scroller-surface',
        'border-[length:var(--field-border-width)] border-border',
        'hover:border-border-hover',
      ],
    },
    // 開啟中(`data-field-open`,欄位外框自己掛的記號)= 維持**聚焦**的框:欄位 + 它自己打開的浮層 = 同一個欄位(field.spec.md「Field state machine」表)。
    // 焦點移進浮層時 focus-within 不成立,少了這條框色就取決於焦點落在哪(改前實測:可打字的 Select 藍、不可打字的灰;可打字的 DatePicker 滑鼠點開藍、
    // 按 ↓ 打開灰,不可打字的都是灰)。2026-11-12 AI 建議、user 採納(世界級對照與出處在 field.spec.md 同一段)。
    // 認 `data-field-open`、不認 Radix 通用的 `data-state="open"`(2026-11-13;理由與「誰掛記號」住 `lib/composite-field-focus.ts` 檔頭最後一段)。
    // 帶 `!`:開著又滑過時不被 `hover:border-border-hover` 蓋回灰框。按鈕類觸發不適用,照舊「開著 = 自己的 hover」(inline-action.spec.md)。
    // 一般與錯誤各有自己的開啟規則,分開放在各自那條(2026-09-25 起就這樣分:當時實測 TimePicker,開啟規則放共用條會把 error 欄位的紅框換掉)。
    // @focus-suppress C — Field 家族 wrapper 自己拿到焦點(Select / PeoplePicker / DatePicker / TimePicker / Combobox 的關閉觸發器);承擔者:同一行的 focus-within:!border-primary(邊框轉色就是這個 tab stop 的框)
    // 2026-09-10:同一個 Field 在可打字時(焦點在裡面的 input)靠邊框轉色、沒有外框;關閉後焦點回 wrapper 若再疊全域外框,Combobox(焦點留在輸入框)與 Select 類
    // 就長成兩種樣子(user:「Combobox 和 select 這兩大類的鍵盤焦點是否設計不一致？」)。Field 家族的焦點指示統一 = 邊框轉色;編輯態不分開著關著、不分滑鼠鍵盤(唯讀只認鍵盤,見下方 readonly 條);
    // 只有 wrapper 型宿主需要(textarea 自己是插入點控件、已 outline-none)。
    { mode: 'edit' as const, variant: 'default' as const, error: false as const, className: wrapper ? 'data-[field-open]:!border-primary focus-within:!border-primary focus-within:hover:!border-primary focus-visible:outline-none' : 'focus-within:!border-primary focus-within:hover:!border-primary' },
    // 純顯示只拿掉左邊:左內距與左邊框歸 0 → 值的第一個可見元素齊控件左緣 = 標籤左緣(C1 甲,user 2026-10-21);
    // 高度、上下內距與上下 1px 透明邊、右側(帶箭頭的純顯示的右邊距、截斷省略號、依內容寬)都不動。
    { mode: 'view' as const, variant: 'default' as const, className: 'bg-transparent border-y-[length:var(--field-border-width)] border-r-[length:var(--field-border-width)] border-transparent !pl-0' },
    {
      mode: 'readonly' as const,
      variant: 'default' as const,
      // 唯讀:靜止是 1px 透明邊框(盒子在、只是看不見),**鍵盤**聚焦時把它轉成主色 —— 長相與編輯態同一種(user 2026-09-10),
      // **滑鼠點不變**(user 2026-11-11;見本檔頂端 JSDoc)。條件 = 瀏覽器 :focus-visible 而且不帶 data-pointer-focus
      //(唯讀文字框滑鼠點瀏覽器也判 :focus-visible,lib/pointer-focus-guard.ts installReadonlyPointerFocusGuard 補掛)。
      // wrapper 宿主:自己是 tab stop(唯讀三兄弟 / 觸發器 / NumberInput)→ focus-visible:;裡面是唯讀 <input>(Input)→ has-[…input…]。
      //   只認 input / textarea:LinkInput 的連結、PeoplePicker 的頭像自己會畫全域外描邊,外框再亮就是一個 tab stop 兩個指示器
      //  (focus-canonical「一個項目只有一個指示器」;2026-11-11 前 focus-within 兩個都亮)。
      // control 宿主(<textarea>)焦點就在自己身上 → focus-visible:。
      // @focus-suppress C — 唯讀的 wrapper 自己是 tab stop(唯讀三兄弟 Checkbox / Switch / RadioGroup、唯讀的 Select 類觸發器、NumberInput);
      //   承擔者:同一行的 focus-visible:not-data-pointer-focus:!border-primary(邊框轉色就是這個 tab stop 的框,與編輯態同一種長相)
      className: ['framed-control', wrapper
        ? 'bg-readonly border-[length:var(--field-border-width)] border-transparent focus-visible:not-data-pointer-focus:!border-primary has-[:is(input,textarea):focus-visible:not([data-pointer-focus])]:!border-primary focus-visible:outline-none'
        : 'bg-scroller-readonly border-[length:var(--field-border-width)] border-transparent focus-visible:not-data-pointer-focus:!border-primary'],
    },
    {
      mode: 'disabled' as const,
      variant: 'default' as const,
      className: [
        'framed-control',
        wrapper ? 'bg-disabled' : 'bg-scroller-disabled',
        'border-[length:var(--field-border-width)] border-transparent cursor-not-allowed',
      ],
    },
    // 錯誤欄位的外框自己拿到焦點(關著的下拉類)時**不關**全域焦點框:紅框不變色,少了那一圈就看不出停在哪(field.spec.md「Error × focus 疊加 canonical」)。
    // 四周沒有空間的兩處改畫在裡面:表格格子 = 下方 naked × error 那條、併排欄位組 = field-control-group.tsx。
    // @focus-suppress B — 產品把這份外框直接掛在可以打字的元素上(contentEditable 編輯器,`:read-write`);承擔者:caret
    // error × 開啟中 = 維持 error 的聚焦框 `data-[field-open]:!border-error`(同 error:false 那條的開啟規則,錯誤勝過聚焦;default 與 naked 共用本條)
    { mode: 'edit' as const, error: true as const, className: wrapper ? 'border-error hover:border-error-hover data-[field-open]:!border-error focus-within:!border-error focus-within:hover:!border-error [&:read-write]:focus-visible:outline-none' : 'border-error hover:border-error-hover focus-within:!border-error focus-within:hover:!border-error' },
  ]
}

/** 單行 wrapper 用的 compounds(同 host='wrapper')。 */
export const FIELD_DEFAULT_CHROME_COMPOUNDS = fieldDefaultChromeCompounds('wrapper')

/**
 * 表格格檢視的上下透明框(2026-12-20,0.1.0-beta.168 BL-755):上下各一條 `--field-border-width` 寬的透明框,讓格子裡的檢視內容跟 Field 檢視外殼同一份幾何 ——
 * DataTable 第一行盒 `--table-first-line` = 1lh + 2 × 框寬,前提是格子裡會換行的內容自帶這兩條框(data-table.spec.md「四、行高模式」第一行盒那一段的載體清單)。
 * 左右不畫:左右那兩條會讓字比表頭多 1(2026-11-25,field-controls.spec.md「軸二 variant」)。
 * 用處只有這一份:本檔 view×naked compound、Textarea view×naked、LinkInput naked 檢視不包外殼那一支、DataTableCellContent —— 不另抄字串。
 */
export const nakedCellViewBorderY = 'border-y-[length:var(--field-border-width)] border-transparent'

/**
 * 欄位外框的互動 class(靜止 / 滑過 / 聚焦 / 自己的浮層開著 / 錯誤 / 唯讀 / 停用),與 DS 自己的欄位同一份;不含尺寸 / 內距。
 * 複合欄位宿主(AgentPromptInput 等 wrapper 型)與**產品自己做的欄位控件**都用它 —— 2026-12-01 起經 `field.tsx` 進根出口(BL-149):
 * 產品在外框宿主上 `className={fieldChromeVariants({ mode, error })}` 並展開 `{...fieldOpenProps(open)}`,開著的框就由這裡帶,
 * 不必(也不准,check_field_family_invariants A.3.3c)自己寫 `data-[field-open]:border-*`。field.spec.md「欄位自己的浮層開著」產品自做控件那條。
 */
// base 空字串 = 不寫 transition-colors:hover 外框一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」;
// 2026-09-26 由底色延伸到外框,待辦總帳 L9 / N4(3))。外框規則來自 fieldDefaultChromeCompounds,單行 wrapper(下方
// fieldWrapperStyles)、多行 Textarea、本常數三宿主共用同一份,三處必須一起不寫過渡。
export const fieldChromeVariants = /* @__PURE__ */ cva('', {
  variants: {
    mode: { edit: '', view: '', readonly: '', disabled: '' },
    variant: { default: '', naked: '' },
    error: { true: '', false: '' },
  },
  compoundVariants: FIELD_DEFAULT_CHROME_COMPOUNDS,
  defaultVariants: { mode: 'edit', variant: 'default', error: false },
})

/** @internal — 最窄多寬:`fieldWidthStyle` 給了就照它,沒給是 0。使用端自己的 `min-w-*` 勝過它。元件自己在外框外面多包的那一層也要用,不然會比外框先縮 */
export const fieldFloorClass = 'min-w-[var(--field-min,0px)]'

export const fieldWrapperStyles = cva(
  [
    // K10 fix(2026-05-04):`group/field` 讓 inner placeholder/text 可透過 `group-data-[field-mode=...]/field:` 變體
    //   各 Field 元件 wrapper 同時加 `data-field-mode={resolvedMode}` 屬性,bareInputStyles 即可
    //   依 mode 切 placeholder color。User canonical:disabled 顯著性優於 muted。
    'group/field',
    // 2026-05-15 H1 root cause fix(user #1 拍板照 AI 與 codex 有共識的最佳建議做 + codex round 1 verify cite 5/5):
    // 加 `min-w-0` 於 base — Field wrapper 為 cell-as-input substrate(DataTable / Form 上下文),
    // parent grid/flex cell 限寬時 wrapper 子 flex children 需 min-w-0 才能縮 + truncate。
    // 之前 SSOT 缺 → `selectedItemRenderer` / value text / Multi tag area 在 narrow cell 無法
    // truncate-with-ellipsis(`Alexander Hamilton Zhang` 直接被 cell overflow-hidden 硬裁無 `...`
    // 甚至蓋住相鄰 cell `—` indicator,圖二 user round 2 直接抓 trigger 越界證據)。
    // 修一處全 Field family 跟動(Input/Select/Combobox/DatePicker/TimePicker/LinkInput/
    // Textarea/NumberInput/PeoplePicker)— 對齊 M17/M19/M23 一處 SSOT + data-table.spec.md「十一、Cell 單行截斷原則」
    // (空間不足一律 ellipsis,不硬裁)DS canonical。
    // 2026-07-08 width 軸:`w-full` 從 base 移入 `width` variant(fill = 原行為 default,
    // 零回歸;hug = w-fit 依內容收縮)。詳 field-controls.spec.md「寬度軸(width: fill / hug)」。
    'inline-flex items-center min-w-0 rounded-md',
    'text-foreground font-normal',
    // 不寫 transition-colors:hover 外框(hover:border-border-hover)一律瞬間,理由與出處同上方 fieldChromeVariants(待辦總帳 L9)
  ],
  {
    variants: {
      mode: {
        edit: '',
        view: '',
        readonly: '',
        disabled: '',
      },
      variant: {
        // default — 完整 Field wrapper chrome(bg-surface、明顯 border、hover/focus 回饋)
        default: '',
        // naked — cell-as-input。**edit×naked 自畫** border +
        // hover:border-border-hover + 「focus-within:border-primary」 + error 紅框(v14 border-based state
        // machine,見下方 compoundVariants);view×naked 只留上下 transparent
        // border(行高契約),左右不畫,由 host cell 提供視覺邊框與左右內距,內部 input 純文字承載。
        // (2026-07-09 `bare` variant 已退役 — 見 field-types.ts FieldVariant 註解;
        //  被 import 的 `bareInputStyles` 常數是內層 input 重置樣式、與此不同物、保留。)
        naked: '',
      },
      size: {
        sm: 'text-body h-field-sm px-[var(--field-px)] gap-2',
        md: 'text-body h-field-md px-[var(--field-px)] gap-2',
        lg: 'text-body-lg h-field-lg px-[var(--field-px)] gap-2',
      },
      // width(2026-07-08 user 拍板,正交軸):寬度軸 — 只改寬度,chrome / hover / focus /
      // error / mode compoundVariants 全部不動(user verbatim「框線和互動和樣式都不變,
      // 只有寬度有變而已 … 把 field 和 value 的寬度都改成 hug」)。
      //   fill(default)— `w-full` 填滿容器 = 與移軸前 base 完全等價(零回歸不變量)
      //   hug — `w-fit` 依內容收縮:value 寬 + 各 slot 元素寬 + gap + field 內 padding;
      //         `max-w-full` 保證窄容器不溢出(min-w-0 保留,仍可 truncate)
      // Benchmark(M22):shadcn v4 SelectTrigger 預設 `w-fit`
      //   https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/select.tsx
      //   Radix Select Trigger intrinsic sizing https://www.radix-ui.com/primitives/docs/components/select
      // fixed(2026-11-15,「尺寸:甲」):`width` 傳數字 = 固定寬,寬度由行內 `width: Npx` 給(本檔 fieldWidthVariant / fieldWidthStyle),
      //   這裡只留 `max-w-full` —— 窄容器裡不超出容器(與 hug 同一條保證)。
      width: {
        fill: `w-full ${fieldFloorClass}`,
        hug: `w-fit max-w-full ${fieldFloorClass}`,
        fixed: `max-w-full ${fieldFloorClass}`,
      },
      // error(2026-07-04 Q1 拍板,SSOT 集中):原散在各控件的 error border classes 因
      // focus-within:!border-primary(!important)被蓋 = dead code(聚焦永遠藍)。
      // DS 邊框是唯一 error 載體 → error 勝 focus 的「顏色」通道;看不到游標的欄位,鍵盤停在哪改由全域焦點框表示
      // (field.spec.md「Error × focus 疊加 canonical」)。錯誤清除(edit-clears-error,useFormValidation)後自然回 focus 藍。
      error: {
        true: '',
        false: '',
      },
    },
    // mode x variant 交叉:visual chrome 由 compoundVariants 決定
    //
    // 欄位自己的浮層開著(2026-11-12;記號 2026-11-13):欄位把 `data-field-open` 寫在外框宿主上
    // (`lib/composite-field-focus.ts` `fieldOpenProps`)→ 外框維持**聚焦**的樣子直到浮層關閉(欄位 + 它的浮層 = 同一個欄位;
    // field.spec.md「Field state machine」表)。按鈕類觸發才是「開著 = 自己的 hover」(inline-action.spec.md)。
    compoundVariants: [
      // default 外框 × mode / error 全部來自 FIELD_DEFAULT_CHROME_COMPOUNDS(單行/多行/複合三宿主同一份;
      // 原本逐條寫在此處的 edit/view/readonly/disabled/error 字串與其 rationale 註解已上移到該常數)
      ...FIELD_DEFAULT_CHROME_COMPOUNDS,
      // (2026-07-09 `bare` variant 退役:原 display×bare / readonly×bare / disabled×bare compounds 已移除。)
      // naked variant — cell-as-input substrate
      //
      // ── 2026-05-06 v14:revert v12 → v9 baseline + keep v13.3 ──
      // v12 `「!absolute」 「-inset-px」` 跟 DataTable 列高跟內容長(當時要寫 rowHeight="hug",0.1.0-beta.160 起每一列都是)不相容(Field 抽 layout flow → cell 塌 42px;
      // user production 回報 Field 沒撐滿 cell、比改之前還糟)→ revert。
      //
      // v14 = v9 baseline border-based state machine + v13.3 focus !important。
      // 暫接受視覺:Field.border-l 跟 prev cell.border-r 視覺 2px 雙線(待另案研究 seamless
      // 方案,約束:SSOT 留 Field state machine + ring 顏色自動跟 border state 同步)。
      // Phase 9 Issue 5 fix(2026-05-10 user 撞 + codex 重比稿 verdict ADOPT):
      //   Field naked variant 之前全寫 「!gap-0」 strip Field family slot gap → indicator(chevron /
      //   calendar / clock)緊連 value 沒間距。違反 item-anatomy slot SSOT。
      //   Codex verdict:「naked 把 chrome stripping 跟 slot anatomy stripping 混在一起。
      //   chrome stripping 合理(去 padding / border / rounded);slot anatomy stripping 不合理
      //   (prefix / content / suffix gap 仍是 item anatomy slot canonical `gap-2`)」
      //   Fix:移除 「!gap-0」,讓 Field family base `gap-2`(field-wrapper.tsx#fieldWrapperStyles)透出來。
      //   Cite:item-anatomy.spec.md L46-50 / L113-122 partial consumer canonical;
      //   field-controls.spec.md「Layout Family」那一段:視覺對齊 Family 1 Menu item layout。
      //   特殊 stack / multi-pill 場景若需 zero-gap,該 component spec 明文例外,不全域 strip。
      {
        mode: 'edit',
        variant: 'naked',
        className: [
          'bg-transparent !rounded-none !h-full',
          // 左右內距 = 格子內距 − 框寬(2026-11-25):框畫在格子邊上,字落在格子左右緣往內 --table-cell-px = 表頭字 = 靜止時的字
          // (靜止時 TD 給 --table-cell-px、下面 view×naked 左右不畫框)。修前寫 --table-cell-px,字在 13、表頭在 12,日期 / 選單欄靜止 12、
          // 一進編輯跳到 13。規則住 field-controls.spec.md「軸二 variant」;閘 scripts/gates/browser/reading-context-invariant.mjs G7
          // 上下內距讀同一個 --table-cell-py(有下分隔線的列已在格子層扣掉線寬,data-table.css「格子的上下內距」段;2026-12-12 BL-447)
          '!px-[calc(var(--table-cell-px)_-_var(--field-border-width))] !pt-[var(--table-cell-py)] !pb-[var(--table-cell-py)]',
          // 框寬在這裡;框色(靜止 / 滑過)不在這條 —— 灰框只屬於沒有錯誤的那條(下一條)。2026-11-17 A55:灰框原本寫在這裡,
          // 而這條排在共用的錯誤條(FIELD_DEFAULT_CHROME_COMPOUNDS 最後一條,不分 variant)之後,tailwind-merge 保留後寫的
          // `border-border` / `hover:border-border-hover`、拿掉錯誤條的 `border-error` / `hover:border-error-hover` → 無框款 × 驗證錯誤
          // 靜止與滑過都是灰框,只剩聚焦 / 開著(帶 `!`)是紅。改成跟 default 一樣:錯誤與否各自一條,不靠排序。
          'border-[length:var(--field-border-width)]',
          // v13.3 SSOT canonical:focus-within !important(同 default + bare;
          // 2026-07-04 Q1:focus 藍移到 error:false compound,error:true 走共用 error compound)
          // 2026-09-25:開啟中的框同樣在 error:false compound(error 開啟中走共用 error compound);2026-11-12 起開啟中 = 聚焦的框
          'group-data-[row-mode=auto]/cell:!items-start',
        ],
      },
      // 錯誤 × 表格格子:那一圈畫在紅框裡面(格子四周沒有空間,focus-canonical.md「問題二」)
      { mode: 'edit', variant: 'naked', error: true, className: 'focus-visible:not-data-pointer-focus:focus-ring-inset-in-border data-[field-open]:data-[field-keyboard-open]:focus-ring-inset-in-border' },
      // @focus-suppress C — naked wrapper 自己聚焦(DataTable 儲存格裡的 Select / DatePicker 觸發器);承擔者:同一行 focus-within:!border-primary
      // 開啟中 = 維持聚焦的框(同 default 的 error:false 條註解;field.spec.md「Field state machine」表)
      // 靜止灰框 + 滑過(A55 從上一條移來):只在沒有錯誤時;有錯誤走共用錯誤條的紅框(閘 field-open-border-invariant.mjs 的 N 驗證錯誤兩列)
      { mode: 'edit', variant: 'naked', error: false, className: 'border-border hover:border-border-hover data-[field-open]:!border-primary focus-within:!border-primary focus-within:hover:!border-primary focus-visible:outline-none' },
      {
        // 2026-05-12 fix v2(M32 root invariant audit):
        //   Q1 root invariant?:cell-as-input view 視覺位置 = `cell.items-{X}` × `Field.height`
        //                       兩變數函數;canonical = autoRow → Field intrinsic + cell.items-start
        //                       (text 在 cell top + cellPadding-y),fixed → Field h-field-md +
        //                       cell.items-center(text 在 cell vertical center)。
        //   Q2 symptom?:`h-field-md` 32px 在 autoRow tall cell + cell items-start → Field 32px
        //              sitting at top,inside items-center default → text center = top+15 ≠ top。
        //              即使 `group-data-[row-mode=auto]/cell:!items-start` 加進來,Field height
        //              還是 32 → text 在 Field 內 top,但 Field 自己 height ≠ 0,offset 13~32px。
        //   Q3 fix layer?:root-layer fix = Field 在 autoRow context 必 「h-auto」 才能讓 text 真正
        //                  flush 到 cell.top + padding。前 v1 只 remove `!h-full` 是 surface-fix
        //                  (沒解決 h-field-md 32px persistence)。v2 真根因 fix:加 `!h-auto`
        //                  override h-field-md → Field intrinsic line-height → cell items-start
        //                  真實 anchor text at cell.top + padding。
        // Edit mode 不動(`!h-full` 保留 — border 必滿格對齊 cell border)。
        // 2026-07-16 round16:view×naked 保持 bare(cell substrate,host TD 給 padding)— 與 view×default
        // (edit 幾何減 chrome 與左內距、留 py 與右側)本質不同用途,**不 collapse**(round14 合併是錯的)。
        // 2026-11-25:透明框只留上下 —— 上下是行高契約(DataTable 第一行盒 --table-first-line 算進去的那 2 × 框寬,data-table.css「格子的上下內距」段);
        // 左右那兩條原本讓字落在 TD 內距 + 1 = 13,比表頭字(12)多 1。字線規則住 field-controls.spec.md「軸二 variant」;閘 G7
        mode: 'view',
        variant: 'naked',
        className: [
          'bg-transparent !rounded-none !px-0 !py-0 !h-auto',
          nakedCellViewBorderY,
        ],
      },
      // 2026-07-16 round16:`readonly×naked` / `disabled×naked` 死格移除 —— DataTable cell 廢除
      //   disabled 態(view 一律 mode="view";displayOrDisabled helper 已刪)+ readonly 從不入 naked
      //   路徑(全庫 0 消費)。軸對稱靠 cva 省略即天然覆蓋(base+size+透明),不需 dead compound 佔位。
    ],
    defaultVariants: {
      mode: 'edit',
      variant: 'default',
      size: 'md',
      width: 'fill',
      error: false,
    },
  }
)

/**
 * 寬度值(`FieldWidth`)→ 外框 cva 的 `width` 軸值:數字走 `fixed`(cva 只留 `max-w-full`,寬度由 `fieldWidthStyle` 的行內
 * `width: Npx` 給);模式詞原樣交給 cva。所有收 `FieldWidth` 的控件一律經這兩支,不各自判斷數字(2026-11-15「尺寸:甲」)。
 */
export function fieldWidthVariant(width: FieldWidth | null | undefined): SizingMode | 'fixed' | undefined {
  if (typeof width === 'number') return 'fixed'
  return width ?? undefined
}

/**
 * 數字寬的行內樣式;與元件自己 / consumer 的 `style` 合併 —— 後者放後面,明寫的 style 照舊勝出。不是數字 → 原樣回傳 `style`
 *(沒有 style 就是 undefined,DOM 不多一個空的 style 屬性)。
 * `parts` = 外框裡有幾個縮不了的零件(圖示、頭像、轉圈、清除鈕、箭頭;沒畫出來的不算):旁邊有長標題把它壓窄時,外框最窄是左右內距、框(26)
 * 加每個零件連間隔(16 + 8;大尺寸 20 + 8),箭頭才不會跑到框外(BL-1350、BL-1377)。圖示的大小跟著欄位字級(字 14 → 16、字 16 → 20),所以寫成 `2em - 4px`。
 * `px` = 不跟著字級走的零件另外加多寬(人員欄位的頭像)。一律在畫的時候算好,不掛上之後才量、才寫:每個欄位各寫一次,一頁很多欄位時每一個都逼瀏覽器重排一次(BL-1297)。
 * 寫成變數由外框的 class 取用,使用端自己寫的 `min-w-*` 照樣勝過它。
 * 最多到整排扣掉一段間隔(標題讓到 0 時間隔還在)與旁邊壓到底還佔的寬(`--field-room`,lib/row-floor.ts 量),那一排不凸出(BL-1374)。
 */
export function fieldWidthStyle(width: FieldWidth | null | undefined, style?: CSSProperties, parts?: number, px = 0): CSSProperties | undefined {
  const fixed = typeof width === 'number' ? { width } : undefined
  if (parts === undefined) return fixed ? { ...fixed, ...style } : style
  // 固定寬本來就比最窄寬小 → 照固定寬。兩個先在裡層取小,瀏覽器算成一個 px:外層第二個值就是最窄寬(lib/hug-room.ts、lib/row-floor.ts 讀它替旁邊的留寬)
  const floor = `${26 + px}px + ${parts} * (2em - 4px)`
  return { ...fixed, '--field-min': `min(var(--field-room), ${fixed ? `min(${floor}, ${width}px)` : floor})`, ...style } as CSSProperties
}

// ── Bare Input Styles ───────────────────────────────────────────────────────

export const bareInputStyles = [
  // 2026-05-15 Q1 真 root cause fix(per codex Round 4 cite-based verdict):
  // 加 `truncate` — 原 bareInputStyles 含 `flex-1 min-w-0` 但無 `truncate / text-overflow` policy。
  // 當 Select `searchable && open` 切 raw `<input placeholder=...>` branch(select.tsx#CustomSelectTriggerContent),
  // bareInputStyles 套上,placeholder 無 ellipsis → narrow cell(<160px)硬裁無 `...`(user round 3
  // 圖一證據)。加 truncate 後 `<input>` `text-overflow: ellipsis` 啟動,符合 user 指出的 placeholder 直接被截掉、
  // 該顯 ellipsis 的 SSOT。對齊 data-table.spec.md「十一、Cell 單行截斷原則」(空間不足一律 ellipsis)+ field-controls.spec.md「共享 contract」
  // 共享 contract(a)「view/readonly/disabled/edit 4 mode 共享同一 renderer」semantic 對齊。
  'flex-1 min-w-0 truncate bg-transparent',
  // @focus-suppress B — B Field 家族輸入控件;承擔者:裸 input;指示器是 wrapper 的邊框轉色(編輯態 focus-within:!border-primary;唯讀只認鍵盤,見 readonly compound)
  'outline-none border-none p-0',
  'text-[inherit] font-[inherit] leading-[inherit]',
  // A3 fix(2026-05-05):`<input>` UA stylesheet 強制 `text-align: start`,阻斷 parent 的
  //   `text-right`/`text-center` 繼承。顯式 `text-align: inherit` 復原(對齊 NumberCell /
  //   CurrencyCell right-align canonical:column meta.align='right' → cell text-right →
  //   input 跟著 right-align)。
  '[text-align:inherit]',
  'placeholder:text-fg-muted',
  // K10 fix(2026-05-04):wrapper data-field-mode=disabled 時,placeholder/text 都切 fg-disabled
  //   依賴 fieldWrapperStyles 的 `group/field` + 各 Field 元件 wrapper 加 `data-field-mode={resolvedMode}`
  //   User canonical:disabled state 顯著性優於 muted(neutral-6 > neutral-7)
  'group-data-[field-mode=disabled]/field:placeholder:text-fg-disabled',
  'group-data-[field-mode=disabled]/field:text-fg-disabled',
].join(' ')

// ── 可打字的欄位:整個外框都是輸入處(2026-09-26,待辦總帳 N53③)────────────────────
//
// 規則 owner:`field-controls.spec.md`「點擊與游標原則」——「讓點擊穿透到底層的 input/select,確保使用者點擊
// Field 內任何位置都能 focus/activate」;游標「input / select → `cursor-text` / `cursor-pointer`」。
// 缺口:startIcon 這類元素靠 pointer-events-none 穿透,但**外框自己的內距與 1px 邊框**底下沒有 input 可以穿透 ——
// 指到那裡外框變色(hover:border-border-hover),點下去輸入處卻不聚焦 =「亮著卻點不到」
//(`ds-canonical/references/hit-area-canonical.md`「它要防的失敗是單向的:看到亮起來卻點不到」)。
// Select / Combobox / TimePicker / PeoplePicker / Textarea 的外框本身就是點擊目標,沒有這個缺口(待辦總帳 N53 實測:點外框與內距都有反應);
// DatePicker.Range 的外框 2026-09-27 起也是(起訖是兩顆鈕、沒有 input 可聚焦,點外框改成開離指標最近那一段,自己寫在 date-picker.tsx;
// 09-27 全面稽核實測抓到它是這一族漏掉的第 7 處);
// 只有「外框包著一個 <input>」的可打字控件有:Input、NumberInput、LinkInput 編輯態 —— 三者一律消費這裡,不各寫一份。
//
// 做法 = 外框 onMouseDown:點在外框裡、而且不是外框裡另一個可操作的東西(行內動作鈕 / 連結 / 另一個輸入)→ 聚焦那個 input。
// 用 mousedown + preventDefault、不用 click:click 之前焦點會先離開 input(blur → focus 閃一下、onBlur 驗證誤觸)。
// 對照與出處逐行列在 `Input/input.spec.md`「點外框 = 點輸入處」;外框用文字游標。

/** 可打字欄位的外框游標(field-controls.spec.md「游標指引」:input → cursor-text)。停用時不掛(停用自有 cursor-not-allowed)。 */
export const FIELD_TEXT_ENTRY_CURSOR = 'cursor-text'

/**
 * 掛在可打字欄位外框的 onMouseDown:點外框內距 / 邊框 / 前置圖示 → 聚焦外框裡的 input。
 * 不需要 ref:input 從外框自己找(三個宿主的 ref 接法各不同,NumberInput 直接轉發 ref)。
 */
export function focusFieldInputFromChrome(event: ReactMouseEvent<HTMLElement>): void {
  if (event.button !== 0) return
  const chrome = event.currentTarget
  const input = chrome.querySelector<HTMLInputElement>('input:not([type="hidden"])')
  if (!input || input.disabled) return
  const target = event.target
  if (!(target instanceof Element) || target === input) return
  // 從欄位長出來、畫在 body 的東西(全文與按鈕名稱的提示、`endSlot` 裡的選單與彈出框):事件照元件樹冒上來,不算點外框。
  // 把焦點搶進來的話,點提示會跳進這一欄;選單與彈出框會以為焦點離開,還沒收到點擊就先關掉。
  // 正在這一欄打字時焦點留著 —— 放掉的話,打到一半的字會被當成離開欄位結算(LinkInput 變紅框)
  if (!pressLandedInDom(event)) {
    if (!input.readOnly) keepFocusOnPointerPress(event, input.ownerDocument.body, input)
    return
  }
  // 外框裡本身可操作的東西(行內動作鈕 / 連結 / 另一個輸入)照它自己的行為走,不把焦點搶給 input。
  // 「哪些東西自有行為」與 LinkInput 連結態外框、cmdk 選單共用一份判準(lib/pointer-press.ts,2026-09-30 自本檔搬出)
  if (isOwnPointerTarget(chrome, target)) return
  event.preventDefault()
  input.focus()
  // 插入點落在點的那一側:點在輸入處右邊(右內距 / 右邊框)→ 放最後,左邊 → 放最前,與直接點在文字右側空白的原生行為一致。
  // 上下內距不動它(focus() 會還原上次的選取)。type=number 沒有 selection API(selectionStart 為 null),跳過。
  if (typeof input.selectionStart === 'number') {
    const box = input.getBoundingClientRect()
    const end = input.value.length
    if (event.clientX >= box.right) input.setSelectionRange(end, end)
    else if (event.clientX <= box.left) input.setSelectionRange(0, 0)
  }
}

/**
 * 欄位裡會隨這一下動作卸載的按鈕(一鍵清空 ×;Combobox Tag × 落到最後一顆時同一個 owner):焦點若在它身上,先交給 owner
 * (觸發欄位內的搜尋框,沒有就是觸發欄位本身),焦點不隨 DOM 卸載掉到 body(combobox.spec.md「Tag 操作」同一條:
 * 「焦點不可因 DOM unmount 掉到 body」)。焦點不在它身上(搜尋框握著焦點、Safari 點按鈕不給焦點)→ 不動。
 * 世界級:rc-select 清空後聚焦容器(https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L711-L721)。
 * 2026-09-30 前:Select「清除選取」、Combobox / PeoplePicker「清除全部」用鍵盤按下後焦點落在 body(實測)。
 */
export function keepFieldFocusBeforeUnmount(leaving: Element | null | undefined, owner: HTMLElement | null | undefined): void {
  const active = leaving?.ownerDocument.activeElement
  if (!leaving || !owner || !active || !leaving.contains(active)) return
  owner.focus({ preventScroll: true })
}

/** 清空後按鈕隨之卸載 —— 焦點在它身上(鍵盤按下 / Chrome 滑鼠按下)時交給誰(參數 = 那顆按鈕) */
export type FieldClearFocusOwner = (button: HTMLElement) => HTMLElement | null | undefined

/**
 * 一鍵清空的「按下」:焦點在這顆按鈕上就先交給 owner(`keepFieldFocusBeforeUnmount`)→ 清。
 * 順序有意義:先交焦點、再清 —— 清完按鈕就卸載,焦點若還在它身上會掉到 body。
 * 2026-11-21(LINK-CLEAR)由 5 處各寫一份收成這一支:Field 家族的 ×(`field-clear-button.tsx` FieldClearButton —— Select / Combobox /
 * DatePicker / 日期區間 / TimePicker / LinkInput)與 AgentPanel 決策卡「清除選取」(文字鈕,只共用按下這一段)。
 * 2026-12-04 起不擋冒泡(BL-214 同族;原本的 `stopPropagation` 選項拿掉):觸發欄位改由自己略過落在 × 上的點擊(lib/pointer-press.ts `FIELD_TRIGGER_OWN_CLICK`)。
 */
export function pressFieldClear(
  event: ReactMouseEvent<HTMLElement> | undefined,
  focusOwner: FieldClearFocusOwner,
  onClear: () => void,
): void {
  if (event) keepFieldFocusBeforeUnmount(event.currentTarget, focusOwner(event.currentTarget))
  onClear()
}

// ── Naked Variant Cell Row-Mode Alignment Propagation ──────────────────────
// SSOT canonical(M19 / 2026-05-05):cell-as-input naked variant 元件**所有內部
// wrapper**(`<span>` 包 Avatar+name 等)必 import + apply 此 SSOT,host cell
// `data-row-mode` 屬性自動 propagate alignment(autoRow → items-start / fixed → items-center)。
//
// 不 propagate 的後果:autoRow 場景下 People / Select / Combobox 內部用
// `inline-flex items-center` hardcode → 視覺垂直置中於 wrapper 自身高度,**沒**頂對齊
// → 跟其他純文字 cell baseline 視覺漂移。
//
// 世界級對照:
//   - HTML <td> default `vertical-align: baseline`(瀏覽器自動 first-baseline align)
//   - cell content 從 host 繼承對齊,不 hardcode self alignment
//
// Hook:`check_field_family_invariants.sh` A.1(原 check_naked_row_mode_propagation.sh 已 folded,write-time BLOCKER)
// Audit:design-system-audit Group N(periodic batch verify)
/**
 * Field 內含 Tag 時的四邊內距(tag.spec.md「圓角與間距」:「Field 的 padding 改為 (field-height − 2px 邊框 − tag-height) / 2(sm 3 / md 3 / lg 5)」,確保 tag 四邊等距)。
 *
 * **公式必須扣掉 2px 邊框**(2026-09-15 像素實測修正):padding 在邊框內側量,而 Tag 垂直置中是在內高
 *(欄高 − 2px)裡置中 —— 舊寫法沒扣邊框,水平 4/4/6、垂直 3/3/5,四邊差 1px。
 * 現在 X / Y 同一個式子:sm (28−2−20)/2 = 3、md (32−2−24)/2 = 3、lg (36−2−24)/2 = 5。
 *   - X:單行與 wrap 都套(取代各元件自帶的 tagPadding)。
 *   - Y:只有 wrap 模式套(單行由 wrapper `items-center` 置中,結果與 Y 相同);第一行 tag 的 y 因此
 *     恆等於單行時的 y,切換 wrap 不位移(舊 `py-1` 寫死 4px 會差 1px)。
 * Tag 高度消費同一個 token `--tag-height-*`(components/Tag/tag.css),沒有第二份字面值。
 * 消費者:Combobox(三條路徑)、Select tag 模式。閘:`scripts/gates/browser/tag-field-vertical-inset.mjs`。
 */
// 2026-11-25:式子裡的「2px 邊框」改讀 2 × --field-border-width(值不變;框寬只有一個住處 tokens/uiSize/uiSize.css)
export const fieldTagInsetX: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-[calc((var(--field-height-sm)_-_2_*_var(--field-border-width)_-_var(--tag-height-sm))_/_2)]',
  md: 'px-[calc((var(--field-height-md)_-_2_*_var(--field-border-width)_-_var(--tag-height-md))_/_2)]',
  lg: 'px-[calc((var(--field-height-lg)_-_2_*_var(--field-border-width)_-_var(--tag-height-lg))_/_2)]',
}
export const fieldTagInsetY: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'py-[calc((var(--field-height-sm)_-_2_*_var(--field-border-width)_-_var(--tag-height-sm))_/_2)]',
  md: 'py-[calc((var(--field-height-md)_-_2_*_var(--field-border-width)_-_var(--tag-height-md))_/_2)]',
  lg: 'py-[calc((var(--field-height-lg)_-_2_*_var(--field-border-width)_-_var(--tag-height-lg))_/_2)]',
}
/**
 * 列的上下內距:py = (field-height − 1lh) / 2 → 單行列高 = 同 size 的欄位高
 *(`selection-item.spec.md`「padding 公式」;`item-anatomy.spec.md` SelectionItem「單行高度 = field-height」)。
 * 1lh 取列自己的字級與行高,所以套用處要同時設字級(text-body / text-body-lg),掃描模式再加 leading-compact。
 * **這條式子的唯一住所**(2026-11-26 起名實相符;之前 item-anatomy.tsx 的 `ROW_PADDING_BY_SIZE` 另寫一份,這裡卻寫「只住這裡」):
 * - SelectionItem(Checkbox / Radio 選項列)、Switch 自帶標題的設定列:閱讀模式,直接用本表
 * - `ROW_PADDING_BY_SIZE`(選單 / 側欄 / 樹狀等列,掃描模式 `leading-compact`):由本表組成,不再自己寫式子
 * - 自己組的名單列(item-anatomy.tsx `ROW_TEXT_PADDING`,快速找 / 閱讀兩種字 × 三種尺寸):同樣由本表組成
 * 住在這支輕量檔、不住 item-anatomy:Switch 不必為了這一行去 import 整支 item-anatomy / selection-item(那兩支會連帶 Avatar)。
 *
 * 式子裡的「欄位高」實際取 `max(欄位高, --item-row-min-h)`:`--item-row-min-h` 預設 0(= 原式)。只有「這一列放大頭像、
 * 卻沒有說明」時設成頭像直徑(MenuItem、SelectionItem(CheckboxGroup / RadioGroup 裡)設在自己的列上;以零件自組的列由 item-anatomy.tsx `ItemAvatar mode="block"` 設在父元素 = 列上;
 * item-anatomy.spec.md「Avatar 尺寸選擇」同一份名單只用一種頭像),
 * 列高 = max(欄位高, 頭像),頭像不超出列的底色。式子仍只住這裡,設值的一方只給「最矮多高」,不另寫一條上下留白。
 */
export const fieldRowPaddingY: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'py-[calc((max(var(--field-height-sm),var(--item-row-min-h,0px))_-_1lh)_/_2)]',
  md: 'py-[calc((max(var(--field-height-md),var(--item-row-min-h,0px))_-_1lh)_/_2)]',
  lg: 'py-[calc((max(var(--field-height-lg),var(--item-row-min-h,0px))_-_1lh)_/_2)]',
}

export const nakedCellRowModeAlign = 'group-data-[row-mode=auto]/cell:items-start'

/**
 * 表格格內的 Tag 區(單選標籤 / 多選 / 多人):DataTable 自動行高時整區只佔「第一行」的高(2026-11-28,BL-045;
 * 規則 = data-table.spec.md「四、行高模式」第一行規則、field-controls.spec.md「多行(Combobox tag wrap)垂直對齊」的格內那一列)。
 * 上下各收 (第一行高 − Tag 高) ÷ 2:單列與換行多列的第一列 Tag 都落在第一行中線,列距不變,比一行字高的 Tag(md 24 > 21)也不把列撐高。
 * - 檢視(`View`):第一行 = 格子的第一行盒 `--table-first-line`(一行字 + 2 × 框寬;DataTable 在每一格算好的長度)。
 * - 編輯(`Edit`):第一行 = 編輯框框內那一行字 = 盒高 − 2 × 框寬 → 編輯框跟其他欄型一樣高,進編輯不位移、列不長高。
 * 只在自動行高的格裡生效(`group-data-[row-mode=auto]/cell:`);固定行高與表格外的欄位不受影響。Tag 高讀 `--tag-height-*`(Tag/tag.css)。
 * 寫法 = styles/base.css 「line-bleed-[子層高]/[錨線]」(element-anatomy.spec.md「第一行中線」):Tag 列會換成多排,沒有格子可包,才用溢出這一份。
 * 消費者:Select 標籤顯示(檢視 / 編輯)、Combobox 的 Tag 列(檢視 / 編輯;PeoplePicker 多人經 Combobox)。
 */
export const nakedCellTagAreaInsetView: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'group-data-[row-mode=auto]/cell:line-bleed-[var(--tag-height-sm)]/[var(--table-first-line)]',
  md: 'group-data-[row-mode=auto]/cell:line-bleed-[var(--tag-height-md)]/[var(--table-first-line)]',
  lg: 'group-data-[row-mode=auto]/cell:line-bleed-[var(--tag-height-lg)]/[var(--table-first-line)]',
}
export const nakedCellTagAreaInsetEdit: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'group-data-[row-mode=auto]/cell:line-bleed-[var(--tag-height-sm)]/[calc(var(--table-first-line)_-_2_*_var(--field-border-width))]',
  md: 'group-data-[row-mode=auto]/cell:line-bleed-[var(--tag-height-md)]/[calc(var(--table-first-line)_-_2_*_var(--field-border-width))]',
  lg: 'group-data-[row-mode=auto]/cell:line-bleed-[var(--tag-height-lg)]/[calc(var(--table-first-line)_-_2_*_var(--field-border-width))]',
}

// ── Cell-as-input View Hover Ring(2026-05-05 v9 — sole remaining ring const)─
// editable cell **view mode hover 提示**(「這 cell 可編,點 → 進 edit」affordance 信號)。
//
// **為何只剩這一個**:Field naked **edit/focus/open state ring 已下沉到 Field default state
// machine**(border-based,2026-05-05 v9 architectural rewrite),不需 outline 平行系統;
// 但 view mode 沒 Field state(view = 純展示無互動),hover 提示需 cell wrapper 自加。
//
// **2026-05-09 v15.17 revert v15.16(user 未同意 ship)— 維持 v15.13 outline+offset:-1**
//
// User 2026-05-09 後續訊息:設計決策要先問過 user、讓 user 決策,不該直接開跑
// 我 commit 698ff58 ship v15.16(box-shadow inset Spec 2 不蓋 grid)= 設計決策結論未 user 同意
// 直接 ship = workflow 違反。Revert 回 v15.13 outline+offset:-1(原 user-accepted 路徑),
// 等 user 拍板 4-邊覆蓋路徑才 ship。
//
// User 並指出我視覺分析又錯:只有右邊被蓋掉,上面、下面、左邊都會露出 cell 的邊框
// 我之前錯說「right + bottom 都覆蓋」,bottom 真實 row border-b 在 cell.outer 外 1px,outline 蓋不到。
//
// 真實 4-邊狀態(re-verified):
//   - right: outline 199-200 = cell own border-r 199-200 → 蓋 1 條線 ✓
//   - top: outline 0-1,前一 row border-b 在 cell.outer 外 → 露 2 條線
//   - bottom: outline 38-39 在 cell 內,row border-b 在 row.outer 內 = cell.outer 外 1px → 露 2 條線
//   - left: outline 0-1,前一 cell border-r 在 cell.outer 外 → 露 2 條線
//
// User 想要 4 邊都覆蓋 = 等 codex unframed brief + user 拍板,本次不 ship。
//
// 之前 v15.13 / 14 / 16 / 17 緣由 → tsc comment 之前版本 + planning RFC
// (跑錯方向 4 次 = 沒 1 次 verify 全面向 + 沒 user 拍板 set design)。
//
// Color `--border-hover` 對齊 Field default hover state token。
//
// **2026-05-10 Slice D Step 2 — Cell host CSS variable suppression**:
// outline color 改用 `var(--table-cell-hover-outline-color, var(--border-hover))`,
// allow DataTable cell host(spreadsheet overlay enabled 時)set 成 transparent
// 抑制 outline,讓 overlay layer 接管 hover ring paint(per RFC Contract 8 「one geometry owner, two paint owners」)。
// flag 關時沒有 overlay 接手 → 格子自己畫滑過外框(預設 `--border-hover`)。
// 這顆是 DataTable 的值(2026-11-15 前叫 --cell-hover-outline-color;說明住 data-table.spec.md「儲存格滑過外框色」,稽核 P16)。
export const nakedCellEditableDisplayHover = 'hover:outline hover:outline-1 hover:outline-offset-[-1px] hover:outline-[var(--table-cell-hover-outline-color,var(--border-hover))]'

// ── Cell-as-input Edge Slot SSOT(2026-05-05 v8 — retire 平行 SSOT,改 L1 消費)───
//
// 前身 `nakedCellPrefixSlot` / `nakedCellSuffixSlot` 是 M1+M17 違反:平行 SSOT 跟
// `patterns/element-anatomy` 的 `<ItemPrefix>` / `<ItemSuffix>` primitive 撞 home。
// 已 retire — Field naked variant 內 prefix / suffix slot 直接消費 L1 primitive:
//
//   import { ItemPrefix, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
//   <ItemPrefix><StartIcon /></ItemPrefix>     // 對 Input.startIcon / Select.startIcon
//   <ItemSuffix>{chevron}</ItemSuffix>          // 對 Combobox / DatePicker / PeoplePicker chevron
//
// **`h-[1lh]` 普世正確**(依據 item-anatomy.spec.md「Prefix 垂直對齊」):
//   - 單行 wrapper items-center → slot 1lh 在 cell 高度中心 = 第一行中線(視覺 = items-center)
//   - 多行 wrapper items-start  → slot 1lh 鎖頂 = 第一行中線
//   不需 conditional `group-data-[row-mode=auto]/cell:` — 我前 v4 自加的 conditional 是過度設計。
//
// State ring 唯一 const `nakedCellEditableDisplayHover` 仍留(下方 L332,見其自述「sole remaining ring const」)— 是 Field naked 專屬,MenuItem / TreeView 用 bg hover 不用 outline。
// `nakedCellRowModeAlign`(wrapper 級)仍留 — 是 cell-context row-mode → wrapper alignment 適配,正交 slot 級。

// ── Readonly tab stop ───────────────────────────────────────────────────────

/**
 * 唯讀觸發器 / 唯讀值框的 tab stop。規則住 field-controls.spec.md「Focus 行為」readonly 那段
 *(「可聚焦但不可編輯的 input / textarea / 唯讀三兄弟 / 唯讀觸發器」);修前 Select / Combobox / DatePicker /
 * TimePicker / NumberInput 的唯讀外框是沒有 tabIndex 的 div,按 Tab 停不到(PR 與 beta.147 實測相同)。
 * tab stop 只在 mode === 'readonly' 才有:view 是純展示(不是表單欄位)、disabled 不可聚焦。`id` 三種都掛 ——
 * FieldLabel 的 `<label for>`、錯誤摘要的 `#id` 連結與 consumer 自己傳的 id,換成非編輯外殼之後照樣指得到這一格(BL-414;修前只有編輯態的 input / 觸發欄位有 id)。
 * 角色沿用該控件編輯態的角色 + aria-readonly(同 checkbox.tsx「mode='readonly' in Field」分支的先例);
 * 說明、錯誤、必填與編輯態接同一組(field.spec.md「產品自己寫的控件怎麼接 aria-*」),呼叫端把 `readonlyFieldAria` 的結果放進 `aria`。
 * 焦點長相由 fieldWrapperStyles 的 readonly compound 承擔(邊框轉主色 1px,與編輯態同一種長相;只在鍵盤聚焦時畫,滑鼠點不變)。
 */
export function readonlyTabStopProps(
  mode: string | undefined,
  role: 'combobox' | 'textbox',
  name: { ariaLabel?: string; labelledBy?: string; id?: string; aria?: ReadonlyFieldAria },
): HTMLAttributes<HTMLElement> {
  if (mode !== 'readonly') return name.id ? { id: name.id } : {}
  return {
    id: name.id,
    tabIndex: 0,
    role,
    'aria-readonly': true,
    ...(role === 'combobox' ? { 'aria-expanded': false } : {}),
    'aria-label': name.ariaLabel,
    // accname 優先序:consumer aria-label > Field 標籤(同 select.tsx CustomSelect trigger 的寫法)
    'aria-labelledby': name.ariaLabel ? undefined : name.labelledBy,
    ...name.aria,
  }
}

export type ReadonlyFieldAria = Pick<React.AriaAttributes, 'aria-describedby' | 'aria-invalid' | 'aria-errormessage' | 'aria-required'>

/** 唯讀外殼念的說明、錯誤、必填:consumer 明寫的優先,沒寫接所在的 Field */
export function readonlyFieldAria(
  field: { descriptionId?: string; errorId?: string; required?: boolean } | null | undefined,
  own: { describedBy?: string; errorMessage?: string; error?: boolean; required?: boolean },
): ReadonlyFieldAria {
  return {
    'aria-describedby': own.describedBy ?? field?.descriptionId,
    'aria-invalid': own.error || undefined,
    'aria-errormessage': own.errorMessage ?? (own.error ? field?.errorId : undefined),
    'aria-required': own.required || field?.required || undefined,
  }
}

/**
 * 唯讀的值照舊隨原生表單送出(field-controls.spec.md「Mode — 表單三態」原生表單送出那一段):唯讀時控件換成一塊文字,原本的 input 不在了,這裡補一個看不見的。
 * 沒給 `name`、或同時停用(明寫 mode="readonly" 又停用時畫面照唯讀)就不放。勾選與開關沒勾、單選沒選時由呼叫端不放,跟可以改時一樣。
 */
export function ReadonlyFormValue({ mode, disabled, name, form, value }: { mode: string | undefined; disabled: boolean; name?: string; form?: string; value: string }) {
  return mode === 'readonly' && !disabled && name ? <input type="hidden" name={name} form={form} value={value} /> : null
}

// ── Empty Value Display ─────────────────────────────────────────────────────

// 2026-07-08 user 拍板(verbatim「我從頭到尾哪裡有說要用全形的」):空值符號 = **半形 hyphen
// `-`(U+002D)**，非全形 em dash `—`(U+2014)。不可編輯(readonly / standalone view /
// table 不可編輯 cell)空值一律此符號 + `text-foreground`(停用時 `text-fg-disabled`;顏色 SSOT = field-context.ts
// `fieldEmptyColorClass`,`text-fg-muted` 列在 field-controls.spec.md 禁止 —— 2026-12-10 BL-381 L-29 更正舊註解)。分流邏輯 SSOT = field-context.ts
// `useFieldEmptyDisplay()`(table-cell 可編輯 → 空白；其餘 → 本常數)。
// 世界級對照:Ant ProTable `columnEmptyText` 預設 `'-'`(U+002D 半形)
//   https://github.com/ant-design/pro-components/blob/master/src/table/Table.tsx
export const EMPTY_DISPLAY = '-'

/**
 * 2026-05-14 I2 fix(per field-controls.spec.md contract (e) view typography canonical):
 * Field family view path bare-span helper — `sm/md → text-body` / `lg → text-body-lg`,
 * 跨 9 元件 view 視覺尺寸統一(user 抓 LinkInput 字體跟其他 Field 不一致 = SSOT 違反)。
 * Consumer:LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker non-D-path bare-span 套此 class
 *(PeoplePicker 2026-11-17 補上,A100;六個元件 × showDisplayEndIcon 兩值的像素閘 scripts/gates/browser/field-view-font-size-invariant.mjs)。
 */
export const fieldDisplayTextClass = (size: 'sm' | 'md' | 'lg'): string =>
  size === 'lg' ? 'text-body-lg' : 'text-body'

/**
 * 2026-07-16 round16 Model A:InlineEdit view 態的幾何 SSOT(抽成 class helper 供 **InlineEdit 純值/標題路徑
 * 與值-格式化路徑** 消費,避免 InlineEdit 自帶重複的 geometry cva〔M17 消重〕)。2026-10-21 C1 甲之後
 * `<Control mode="view">` 自己的 view×default 左側是 0(值齊標籤),本 helper 只給 InlineEdit 用。
 *
 * 回傳「edit 幾何減 chrome」的排版盒:
 *   - 左右:`px-[var(--field-px)]`(= edit 內距;垂直排靠 InlineEdit 外伸 `--field-bleed`(框寬 + 內距)拉回欄左緣後,值落標籤左緣)
 *   - 高度下限(單行 / 多行共用):「min-h-[calc(var(--field-height-N)_-_2_*_var(--field-border-width))]」 N∈{sm,md,lg}。扣兩個框寬 = InlineEdit 靜止外框
 *     上下各一條透明邊框(inline-edit.tsx view 外框 `border-[length:var(--field-border-width)] border-transparent`;min-h 給在內層、邊框在外層)→ 外框含邊框
 *     = --field-height-N = edit `<Input>` 的外框高,view↔edit 零跳(inline-edit.spec.md「純文字 view↔edit 零跳」)。同一個邊框修正:
 *     uiSize.css --field-control-py-* 的 −1px、本檔 tagPadding 的 −2px。2026-11-25 前沒扣 → 靜止 30 / 編輯 28(sm)。
 *   - 單行:`items-center`(垂直置中於 field 高度,= edit 單行)
 *   - 多行:`items-start` + 「py-[var(--field-control-py-N)]」(頂對齊 + 上下內距,**= Textarea edit 同一 token**,textarea.tsx;
 *     read↔edit 零跳)。⚠️ 與 Textarea 同值 = SSOT 契約,`scripts/gates/static/inline-edit-view-geometry-invariant.mjs`
 *     機械鎖(Textarea py 一改即紅;min-h 的 −2px 同一支鎖)。
 *
 * 值-格式化路徑(Select→Tag / Date / avatar)同樣用此 helper **包住** `<Control mode="view">`(inline-edit.tsx
 * 委派分支;委派控件 view 左側皆 0 → 包住後統一 field-px),內部間距仍由控件 view mode 提供。
 */
export const fieldViewGeometry = (size: 'sm' | 'md' | 'lg', multiline?: boolean): string =>
  cn(
    'flex w-full min-w-0 px-[var(--field-px)]',
    size === 'sm' && 'min-h-[calc(var(--field-height-sm)_-_2_*_var(--field-border-width))]',
    size === 'md' && 'min-h-[calc(var(--field-height-md)_-_2_*_var(--field-border-width))]',
    size === 'lg' && 'min-h-[calc(var(--field-height-lg)_-_2_*_var(--field-border-width))]',
    // 多行 view py 必等於 Textarea edit py(同一 --field-control-py-* token),否則
    // InlineEdit 多行 read↔edit 垂直跳位;scripts/gates/static/inline-edit-view-geometry-invariant.mjs 機械鎖。
    multiline && 'items-start',
    multiline && size === 'sm' && 'py-[var(--field-control-py-sm)]',
    multiline && size === 'md' && 'py-[var(--field-control-py-md)]',
    multiline && size === 'lg' && 'py-[var(--field-control-py-lg)]',
    !multiline && 'items-center',
  )
