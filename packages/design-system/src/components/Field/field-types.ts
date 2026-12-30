// ── Field Mode ───────────────────────────────────────────────────────────────
//
// 4 模式 canonical(2026-05-05 expand;2026-07-16 round16 `display`→`view` 更名 + Model A 幾何):
//   edit     — 一般可編輯 input(預設 variant:border + bg)
//   view     — **純展示值(非表單)**;語意「要呈現給人看的值本體」(cell / InlineEdit / 詳情)。
//              view = edit 幾何減 chrome 與左內距(透明 bg/border,保留高度、上下內距與右側,**左側歸 0 → 值齊標籤**,
//              C1 甲 2026-10-21);InlineEdit read↔edit 零跳由 fieldViewGeometry 外包補位。對齊 Bootstrap
//              `.form-control-plaintext`(上下保留、左右 0)。詳 field-controls.spec.md「軸一 view mode」。
//   readonly — input chrome + non-editable(bg-readonly,鍵盤聚焦時邊框轉主色 1px;「這是 input 但鎖了」);表單語境、值仍算數可選取
//   disabled — input chrome + disabled state(灰底,不可互動,不送出,語意「目前不適用」);表單專屬
//
// `view` vs `readonly` 判別:
//   - 「純展示值、非表單」(DataTable cell / InlineEdit view / ProfileCard meta) → `view`
//   - 「表單欄位但目前不可改、值仍送出」(form 鎖部分欄位) → `readonly`
//
// 命名(命名 3-test 全過):MUI X cellMode=view / Atlassian readVIEW 字根 / 與 edit 成對。
// World-class refs(M22 verified):
//   Carbon: https://carbondesignsystem.com/patterns/read-only-states-pattern/
//   PatternFly: https://www.patternfly.org/components/inline-edit/design-guidelines/
//   Cloudscape: https://cloudscape.design/patterns/general/disabled-and-read-only-states/
export type FieldMode = 'edit' | 'view' | 'readonly' | 'disabled'

// ── Field Variant ────────────────────────────────────────────────────────────
//
// 視覺外殼(公開 1 + internal 1;2026-07-09 user 拍板退役 `bare`,2026-07-14 API 策展 E user 拍板
// 全部收窄,把 naked 從公開 union 拆出 — 見下方 note):
//   default — 含 border + bg(一般 form input,= Ant outlined / MUI outlined)。公開 FieldVariant 唯一值
//   naked   — @internal(FieldVariantInternal)。cell-as-input(host cell substrate)。edit×naked 自畫
//             border-based state machine(rest → hover → 「focus-within:border-primary」 → error 紅框);
//             view×naked 用 transparent border,由 host cell 提供視覺邊框。
//             對齊 Airtable / Notion / Excel cell editing。唯一合法消費者 = DataTable cell-registry
//             (field-controls.spec.md「軸二 variant」明文)— consumer 直傳 `<Input variant="naked">`
//             會繞過 canonical chrome / focus,故公開型別排除
//
// **`bare` 退役紀錄(2026-07-09)**:原「透明外殼、hover/focus 才顯 border」variant,2026-05-05 加入時
//   宣稱用途 = toolbar inline editing(FileViewer zoom / config toolbar)。實測全 repo(DS + apps + stories)
//   `variant="bare"` **零真實 JSX 消費者**:唯一出現處是一個 ❌ 反例 story + 過時註解(含錯誤宣稱 FileViewer
//   縮放用 bare — 實為 default variant 的跟內容寬小輸入框;今天的寫法是 `<Input size="sm" width="hug">`,`autoWidth` 2026-11-15 已移除)。其目標場景已被 default(toolbar,
//   對齊「邊框給互動元素、輸入框就該有邊框」原則)與 naked(cell-as-input)覆蓋 → 純冗餘,移除。
//   ⚠️ 注意:被大量 import 的 `bareInputStyles` 常數(field-wrapper.tsx)是**內層 <input> 的重置樣式**
//   (透明底 / 無 border / 繼承字體),與本 variant 同名但不同物,**保留不動**(8 個控件共用)。
//
// 透傳機制:Field 透過 FieldContext.variant 一次宣告,所有 child Field control 自動繼承。
// per-control prop override 可覆寫 context。
//
// Benchmark(M22 verified 2026-07-09):Ant `Input variant` 有 borderless(https://ant.design/components/input/)
//   → 「無邊框輸入框」概念世界級合法;但 Material M3 只有 filled/outlined 無無邊框變體
//   (https://m3.material.io/components/text-fields/guidelines),MUI standard(underline)已 deprecated。
//   我們的取捨:無真實消費場景 → 不保留純預留 variant(對齊自家「消費既有、不憑空造」原則)。
export type FieldVariant = 'default'

/**
 * @internal Substrate union — 公開 FieldVariant + `naked`(cell-as-input)。
 * 2026-07-14 API 策展 E(user 拍板全部收窄):naked 從公開 union 拆出,型別層防 consumer
 * `<Input variant="naked">` 繞過 canonical chrome / focus。內部實作(field-wrapper cva、各控件
 * useResolvedFieldVariant 分支)吃本型別;唯一合法 naked 傳入點 = DataTable cell-registry
 * (field-controls.spec.md「軸二 variant」明文)。
 */
export type FieldVariantInternal = FieldVariant | 'naked'

/**
 * @internal 型別層 naked 通道 — 把 Field control 的公開 `variant?: FieldVariant` widen 為
 * FieldVariantInternal(純型別、零 runtime;元件 runtime 本就支援 naked)。消費者:DataTable
 * cell-registry(naked 起點)+ PeoplePicker(wrapper forward 給 Select / Combobox,M30 全 surface
 * forward)。保留原 call signature 與 statics(`Pick<C, keyof C>`),widen 方向與函式參數
 * contravariance 相容,故單次 assertion 可過(非 `as unknown as` 雙跳,型別仍受檢)。
 */
export type WithFieldVariantInternal<C> = C extends (props: infer P) => infer R
  ? ((props: Omit<P, 'variant'> & { variant?: FieldVariantInternal }) => R) & Pick<C, keyof C>
  : never

// ── Field Width ──────────────────────────────────────────────────────────────
//
// 寬度軸(2026-07-08 user 拍板,正交於 mode / variant / size — 只改寬度,chrome 與互動不變):
//   fill — `w-full` 填滿容器(default;form 直欄對齊 / DataTable cell 滿格)
//   hug  — `w-fit max-w-full` 依內容收縮:value 寬 + 各 slot 元素寬 + gap + field 內 padding
//          (什麼時候用:field-controls.spec.md「寬度軸(width: fill / hug)」)
//
// Benchmark(M22 verified):
//   shadcn v4 SelectTrigger 預設 `w-fit`
//     https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/select.tsx
//   Radix Select Trigger intrinsic sizing
//     https://www.radix-ui.com/primitives/docs/components/select
//
// SSOT:fieldWrapperStyles `width` variant(field-wrapper.tsx)+ field-controls.spec.md「寬度軸」。
//
// 2026-11-15 尺寸參數收成一套(user 2026-11-11 回覆「尺寸:甲」;甲 = 決策頁選項原文,AI 擬、user 選:「寬度一律叫 width,可以填 "fill"(撐滿)、
// "hug"(跟內容)或數字;高度同理;上下限叫 minWidth / maxWidth;大小檔位叫 size。輸入框、下拉需要固定寬時也用 width 填數字。
// 舊名字保留一個版本,畫面不變。」;其中「舊名字保留一個版本」已被 user 2026-11-15 原話取代 —— 0.x 不留舊名,見 props-naming.md「相容政策」):欄位家族的 width 多收數字 = 固定寬(px)。全 DS 的規則住
// `ds-canonical/references/props-naming.md`「尺寸參數」(唯一住處),這裡只放型別。

/** 寬 / 高的模式詞:`fill` 撐滿容器、`hug` 跟內容。全 DS 的「撐滿 / 跟內容」只准用這兩個字(props-naming.md「尺寸參數」)。 */
export type SizingMode = 'fill' | 'hug'

/** 欄位家族的寬度:模式詞,或數字 = 固定寬(px;窄容器裡仍不超出容器)。數字的落地住 field-wrapper.tsx `fieldWidthVariant` / `fieldWidthStyle`。 */
export type FieldWidth = SizingMode | number

/** 有提示字的欄位共用(Input / Textarea / LinkInput / NumberInput / Select / Combobox / PeoplePicker / DatePicker / DatePicker.Range / TimePicker) */
export interface DisabledPlaceholderProps {
  /**
   * 停用又沒有值時,畫這個欄位寫的 `placeholder`(停用的淡色),不畫「-」。預設關。
   * 只在提示字說得出「為什麼還不能填」時打開(例:「先選專案」),並在同一處寫 `@ds-misuse-allow: <理由>`;沒寫 `placeholder` 照舊畫「-」。
   * 規則住 field-controls.spec.md「null / undefined 值」。
   */
  showPlaceholderWhenDisabled?: boolean
}

// ── Menu Empty-state Min Height(已退役,2026-09-08 user 拍板)────────────────────────────
// 舊的「空狀態最小高度 = 欄位高度 × minRows + 16px」公式(2026-04-10 加,只寫「視覺一致」)已移除:
// 沒有結果 / 載入中改成 `MenuItem message` 訊息列,高度由列幾何決定,與 1 筆結果等高。owner:select-menu.spec.md「Empty state」。

