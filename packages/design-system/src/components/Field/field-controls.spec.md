---
component: FieldControls
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
  - isStructural
---

# Field Controls 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> Family 4 (Field Control Layout) SSOT owner。Input / NumberInput / DatePicker / Select / Combobox / LinkInput / TimePicker / Textarea / PeoplePicker 等皆消費 `fieldWrapperStyles` / edit-readonly-disabled 三態 mode architecture / endAction 處理 / `mode="view"` 渲染 pattern / Inline Action canonical(後者也 cascade 到 Sidebar / TreeView / DropdownMenu)。scope 本質 > 單一元件。

> **注意**：此文件是 Field Controls（名單見「哪些元件吃 `<Field disabled>` cascade」)**共用**的設計原則;表單的 Layout 容器 `Field`(label / control / description / error 的排版與狀態 context)是另一個元件,住 `Field/field.spec.md`(分工見該檔「與 Field Controls 的職責切分」)。

**Layout Family**：依 `patterns/element-anatomy/element-anatomy.spec.md` 的 4-Family taxonomy,本 spec 是 **Family 4（Field Control Layout）的 SSOT**(消費者名單 = 上方引言)。結構 `fieldWrapperStyles + [startIcon?] [<editable content>] [endAction?]`，**視覺對齊 Family 1（Menu item layout）**——Select trigger 的高度 / 字體 / icon size / 水平內距必須跟它的 SelectMenu options 連續一致;水平內距兩邊同值,field 走 `--field-px`、row 走 `--item-px: var(--field-px)`(owner `patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」)。

## 定位

Field Controls 是資料輸入與顯示的基礎元件。每種資料類型（text、number、date、select...）對應一個元件，同時服務 Form 和 DataTable：
- **Form**：用 Field Controls 的 edit / readonly / disabled 三態（在 Field 容器內）
- **DataTable**:以 Field Controls 的 `mode="view"` 渲染 cell

每個元件擁有該類型的格式化邏輯（唯一真實來源），Form 和 DataTable 消費同一份 code。

## 架構

每種資料類型一個元件,跟 `Field/` 平行放;共用的東西各只有一份,控件不各寫一份:

| 共用的東西 | 住哪(`Field/` 底下) |
|---|---|
| 外框、尺寸、寬度、裸輸入框樣式、點外框聚焦 | `field-wrapper.tsx` |
| context、各狀態的 resolver hook、空值 hook、surface | `field-context.ts` |
| 型別(`FieldMode` / `FieldVariant` / `FieldWidth`) | `field-types.ts` |
| 清除 ×、`endAction`、字數計數、只顯示值的唯讀 / 檢視 | `field-clear-button.tsx`、`field-end-actions.tsx`、`field-count.tsx`、`field-value-display.tsx` |
| 浮層開著的記號、離開欄位才算 blur | `../../lib/composite-field-focus.ts` |

每個元件統一以 `mode` prop 切換樣態：
1. **edit / readonly / disabled** — Form 用，可編輯 / 鎖定 / 不可用
2. **`mode="view"`** — 純格式化顯示，用在三處:DataTable cell、InlineEdit 的靜止態(委派路徑)、Field 層純顯示 `<Field mode="view">`(唯一用途 = 整組按「編輯」才變表單的區塊平常的樣子,`./field.spec.md`「閱讀情境」的「不變與邊界」)。不在原地變成表單的唯讀資訊區塊不用它,用 `DescriptionList`(`./field.spec.md`「何時不用」)

四種模式的中文是**編輯(edit)、唯讀(readonly)、檢視(view)、停用(disabled)**,同 Field 展示頁「四種模式怎麼選」。指模式時寫「純顯示」「純展示」「展示」「view 態」的,都是同一個檢視【AI 推導】。

### 新的欄位控件照這張表

| 要決定的 | 答案 | 完整規則 |
|---|---|---|
| 高度、字級 | 高 `--field-height-{size}`(同 size 的 Button 一樣高);字 sm / md 14、lg 16;`size` 沒寫時照 Field → 區域 → md | 「Size」「Field context cascade」 |
| 內距 | 左右 `--field-px`(12),不隨 size / 密度變;單行上下由高度置中,多行 `--field-control-py-{size}`;框裡放 Tag 時左側改四邊等距 | `../../tokens/uiSize/uiSize.spec.md`「Field Horizontal Padding」「Field Control Vertical Padding」、「右側元素」 |
| 寬度 | 預設撐滿容器;依內容 `width="hug"`、固定寬填數字 | 「寬度軸」 |
| 可編輯 | surface 底 + 看得見的邊框;滑過深一階;聚焦、自己的浮層開著 = 邊框轉主色 | 「Mode」、`field.spec.md`「Field state machine SSOT」 |
| 唯讀 | 灰底、看不見的框、字 `foreground`;型別圖示、×、行內動作都收掉;Tab 停得到、滑鼠點不變 | 「Mode」「Focus 行為」 |
| 停用 | 灰底、看不見的框、字與圖示 `fg-disabled`;型別圖示留著,×、行內動作收掉 | 「Mode」「下拉箭頭」 |
| 檢視(`view`) | 沒有底色與看得見的框,值齊標籤左緣;只有值,不是停點 | 「軸一 `view` mode」 |
| 表格格子裡 | `variant="naked"`,只有 edit / view 兩態;框與內距由格子給,字在格內 `--table-cell-px` | 「軸一 `mode`(4)× 軸二 `variant`(2)」 |
| 錯誤 | 只在可編輯時:邊框 `--error`,聚焦、浮層開著都不變;看不到游標的欄位,鍵盤停上來時外面多一圈焦點框;不放狀態圖示,說明畫在框下 | 「Error」、`field.spec.md`「Error × focus 疊加 canonical」 |
| 沒有值 | 可編輯 = 提示字;唯讀 / 檢視 =「-」`foreground`;停用 =「-」`fg-disabled`(產品有理由時可改畫自己的提示字);可以編輯的表格格 = 空白 | 「null / undefined 值」 |
| 清除 × | 有值或框裡有字才出現,在型別圖示左邊;唯讀 / 停用不出 | 「下拉箭頭」clearable 列、`field-interaction.spec.md` |
| 沒有輸入框的(開關、單選、滑桿) | 唯讀 = 灰框 + 只顯示值,檢視 = 同一個值、沒有框 | 「Boolean / 單選控件的 readonly」 |

## Field 框架地圖(兩軸 + InlineEdit 疊上層)— SSOT(2026-07-09 原記 user 拍板收斂,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)

Field 家族 = **一個 `fieldWrapperStyles` cva + 兩條正交軸**;`InlineEdit` 是**疊在其上的組合 primitive**,不屬於任一軸。此段為「框架為何長這樣」的單一住所。

**軸一 `mode`(4)× 軸二 `variant`(2)**:`variant` 只有 `default`(公開,完整外框)與 `naked`(`@internal`:表格格子本身就是外框,只有 DataTable `cell-registry.tsx` 用;型別 `field-types.ts` `FieldVariant` / `FieldVariantInternal`)。

| | edit | view | readonly / disabled |
|---|---|---|---|
| `default` | 完整外框 | edit 幾何減外框與左內距(下方「軸一 `view` mode」) | 灰底框(下方「Mode」) |
| `naked` | 邊框式狀態(`field.spec.md`「Naked variant」) | 只留上下透明框,左右不畫、內距由格子給 | 沒有這個組合:不能編輯的格 = `view` + `editable=false` |

- **格裡的字,兩態都在格子左右緣往內 `--table-cell-px`(= 表頭字)**:靜止 = 格子內距 `--table-cell-px` + 0;編輯中框畫在格子邊上 = 框寬 + 左右內距(`--table-cell-px` − `--field-border-width`)。閘 `scripts/gates/browser/reading-context-invariant.mjs` G7。
- **上下透明框** = 行高契約 `--table-cell-py` 減掉的那一份(`../DataTable/data-table.spec.md`「四、行高模式」)。所有框寬都讀 `--field-border-width`(`../../tokens/uiSize/uiSize.spec.md`「Field 外框寬與框內字線」)。

**軸一 `view` mode**:`view` = 非表單的值呈現,用在哪三處照本檔開頭「每個元件統一以 `mode` prop 切換樣態」第 2 點。

- **`view×default` = edit 幾何減外框與左內距**:保留 `h-field`、上下內距、上下與右側的透明邊(`--field-border-width`)、右內距(帶箭頭時的箭頭位置);拿掉底色與看得見的邊框;**左內距與左邊框歸 0** → 值的第一個可見元素齊控件左緣 = 標籤左緣(user 2026-10-21 在確認頁 C1 留言:視覺上全部對齊標籤是肯定且必須的〔UD-U1021-13〕)。實作 = `field-wrapper.tsx` 的 view×default compound;要外框就改用 `readonly`,或開控件的 `showDisplayEndIcon`。
- **`view×naked`** 的內距由格子給,跟 `view×default` **不同用途、不合併**。
- **InlineEdit 的讀 ↔ 編輯零跳**由它自己外包的 `fieldViewGeometry` 補位(下一段),不靠 view×default 的左內距。
- 世界級同向:Bootstrap [`.form-control-plaintext`](https://github.com/twbs/bootstrap/blob/main/scss/forms/_form-control.scss)(上下保留、左右 0)、Salesforce [`.slds-form-element__static`](https://github.com/salesforce-ux/design-system/blob/master/ui/components/form-element/base/_index.scss)(無左右內距)。
- 閘:`scripts/gates/browser/reading-context-invariant.mjs` G1-V(值左緣 = 標籤左緣,兩種標籤位置)、`scripts/gates/browser/field-text-left-edge-invariant.mjs`(值左緣 = 控件左緣)、`scripts/gates/static/inline-edit-view-geometry-invariant.mjs`(多行 view 上下內距 = Textarea edit)。

**軸二 就地編輯 host(InlineEdit ＝ DataTable cell,同一份語義)**:只有 **`view ↔ edit` 二態 + `editable` 判準閘**(布林/callback,預設 true),**無 disabled 態**——世界級就地編輯 detail-pane / grid 皆無 disabled cell:[MUI X isCellEditable](https://mui.com/x/react-data-grid/editing/) / [AG Grid editable](https://www.ag-grid.com/react-data-grid/cell-editing/)。`editable=false` → view 無 hover 入口、無藍框、**不灰化**;永久唯讀值也用它(InlineEdit「editable 閘」),不用 disabled。

**InlineEdit ≠ mode ≠ variant**:它是 **view↔edit 二態切換**,站在 mode 軸**之上** —— 靜止 = 純值/格式化(內容 + 隱形 Pressable),點擊/Enter 才生一個 **edit-mode Field 控件**(預設 `<Input mode="edit">`,可 `renderEdit` 換 Textarea/Select);編輯態就是那顆原本的欄位控件,不另做一套外觀。InlineEdit 不自帶 geometry cva,**兩條 view 路徑都用 `fieldViewGeometry`(左右 `--field-px`)**:(a) 值-格式化路徑用它**包住** `<Control mode="view">`(控件自己的左內距是 0,內部格式化間距仍由控件給);(b) 純值/標題直接套。對齊盒(標籤在上外伸 `--field-bleed`、標籤在左不外伸)、滑過底色、焦點框、點得到的範圍住 `../InlineEdit/inline-edit.spec.md`「幾何典範」;同組欄位的對齊、標籤色與列高住 `./field.spec.md`「閱讀情境」。

**`naked` vs `InlineEdit`(不同層級,非冗餘)**:`naked` = 視覺外殼變體(chrome 層),靜止態**仍是控件**(裸 input),對應 in-cell 即時編輯;`InlineEdit` = 互動組合(behavior 層),靜止態**不是控件**(純值),對應 click-to-edit。各自獨立。

**InlineEdit 多行 / padding / 零位移契約(Model A)**:讀 ↔ 編輯零跳 = view 與 edit **同一顆控件、只差外框**。多行的 view 上下內距 = Textarea edit 同尺寸的 `--field-control-py-{size}`;多個 Tag / 頭像換行時的上下內距由委派控件的 view mode 提供(= 它 edit 的上下內距)—— 故 view×default **不可** collapse 成 `!py-0`。進編輯時純文字零跳,Tag 左移 9px(只來自 edit 的 tagPadding,接受)。完整規則住 `../InlineEdit/inline-edit.spec.md`「幾何典範」。

## Mode — 表單三態 (view 見下方 View 段)

下表涵蓋 Form-context 三態(edit / readonly / disabled);完整 `FieldMode` 為四值(`'edit' | 'view' | 'readonly' | 'disabled'`,2026-07-16 `display`→`view` 更名),`view`(非表單值呈現)於下方 `## View` 段記載。

| Mode | 底色 | 邊框 | 文字色 | 用途 |
|------|------|------|--------|------|
| `edit` | surface | border（hover 深一階、focus primary） | foreground | 表單可編輯欄位 |
| `readonly` | neutral-2(`--bg-readonly`)| 無 | foreground | 表單中不可編輯但可見的欄位;有就地編輯的區塊裡也可用(想明確表示不能改時;代價見 `../InlineEdit/inline-edit.spec.md`「editable 閘」,user 2026-12-08);表單送審後整張鎖住時用不用它 → `./field.spec.md`「何時不用」 |
| `disabled` | neutral-2(`--bg-disabled`)| 無(跟別的控件接成一排時有 → `../FieldControlGroup/field-control-group.spec.md`「停用的那一格」) | fg-disabled | 表單中被停用的欄位;有就地編輯的區塊裡不用(不能改的值一律 `editable={false}`,同上) |

三種模式共用同一個 wrapper 結構（`fieldWrapperStyles`），只有底色、邊框、文字色不同。

**Boolean / 單選控件的 readonly**(2026-06-12;查無 user 原話,AI 推導,BL-269):Field 內唯讀 = 同一個 `fieldWrapperStyles` readonly 灰框 + 只顯示值,不留全彩控件 —— 同一張表單裡文字控件有灰框鎖定訊號,全彩的開關會誤導「仍可操作」。view = 同一個值、沒有灰框(user 2026-12-22,原話見 `../Slider/slider.spec.md`「Readonly 與 View」)。不在 Field 裡的 `readOnly`(settings list / SelectionItem row)維持原樣、只鎖互動。

| 控件 | 顯示的值 |
|---|---|
| Checkbox / Switch | 勾 / 叉圖示:true = Check、false = X、Checkbox 部分勾選 = Minus 橫槓,中性前景色(`../SelectionControl/boolean-value.tsx` 的 `BooleanValueIcon`) |
| RadioGroup / SegmentedControl | 選中項的文字(同 Select readonly) |
| Slider | 數值 |
| Rating(**例外:不包灰框**) | 精簡版「★ 4.7 (12,843)」:一顆實心星 + 數值 + 選填評論數,`role="img"`(user 2026-09-26「唯讀直接一律給精簡版」,`../Rating/rating.spec.md`「整顆與精簡版」規則 2) |

**改到一半變成不能編輯(停用、唯讀、檢視)**:打了還沒送出的字、面板裡還沒按「確定」的選擇當下放棄,不代替使用者送出;鎖著時畫的是真的值,恢復後看到的也是它【AI 推導 2026-12-28:草稿只活在編輯中。這時輸入框換成另一個元素,瀏覽器不送失焦,「離開就送出」不會跑】。自己留草稿的都照這條:DatePicker(單日、區間)、NumberInput、LinkInput、FileViewer 的說明、InlineEdit(`../InlineEdit/inline-edit.spec.md`「退出 edit 態」);Input / Textarea 邊打邊送,沒有草稿。閘 `scripts/gates/browser/datepicker-typeable-open.mjs` H-lock-draft、H-lock-inline。

**原生表單送出**:可以改的時候送得出值的控件(給了 `name`),唯讀時照舊送同一個值;停用的不送【AI 推導:HTML 的 `readonly` 照送、`disabled` 不送,<https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constructing-the-form-data-set>】。沒勾的勾選框與開關、沒選的單選不送,跟可以改時一樣。唯讀時原本的輸入框換成一塊文字,由 `field-wrapper.tsx` `ReadonlyFormValue` 補一個看不見的;DatePicker、TimePicker、Combobox、LinkInput、多選的 PeoplePicker 可以改時就不隨原生表單送,唯讀也不送。

### Loading state(這個值在讀取 / 驗證 / 儲存)

Loading **不是第四個 mode**,是 `edit` 的子狀態:**仍可輸入** —— 這段期間 user 常要接著改,凍結這一格反而打斷(Ant Input.Search 同:只有搜尋鈕轉圈,[Search.tsx#L167-L172](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L167-L172))。例外:Rating、FileUpload 的 `loading` 期間不能操作,長相見各自規格。

**什麼時候轉這一格**:`loading` = **這個值**自己在讀取 / 驗證 / 儲存。

| 情境 | 這一格的 `loading` |
|---|---|
| 讀取現值;沒有送出鈕、改了就存的值正在存(存之前的檢查也算) | 轉 |
| 按下表單的送出鈕(含送出時才做、要打 API 的檢查) | **不轉**,轉的是送出鈕:那段期間只看 `useFormValidation` 的 `isSubmitting`(`./form-validation.spec.md` 規則 9 與「Double-submit 防護」) |
| 選項清單抓失敗 | 不轉、也不變紅,用 `optionsError`,只在選單內說(`../SelectMenu/select-menu-load-error.spec.md`) |
| 選項清單在抓 | 不轉,用另一個字 `optionsLoading`,指示只在選單內(`../SelectMenu/select-menu.spec.md`「Loading」);Input 沒有選項清單,所以沒有這個 prop |

出處:user 2026-09-09「有時候 field control 內的值也需要驗證讀取或是更新,照理說是運用其右側那個 circular progress,但這跟選單的內容讀取是兩件事欸,世界級的設計怎麼做?」;前兩列的分界【AI 推導 2026-12-23:這句 + form-validation 規則 9「驗證在送出時做」】。

**怎麼畫**(有 `loading` 的:Input / Select / Combobox / PeoplePicker;NumberInput 不提供,見 `number-input.spec.md`「Loading」):
- 外框(觸發點)掛 `aria-busy="true"`,放一顆 `CircularProgress`:尺寸 = 該 size 的圖示(sm / md 16、lg 20),顏色走預設 `text-info`(`../CircularProgress/circular-progress.spec.md`「顏色策略」),都由控件自己給。
- 位置:Input 在 `endAction` 的位置(兩者互斥,loading 優先);Select / Combobox / PeoplePicker 在 ChevronDown 左邊,與選單開關、選項多寡無關。`startIcon` 不受影響。
- ❌ 不自己用 absolute 疊一顆轉圈(跟 `endAction` 對不齊),一律用 `loading` prop。

### disabled 的停用原因

停用原因由外部承擔，不在 input 內放 info icon：
- **Form help text**：在 input 下方說明（Form 層負責）—— 使用者必須知道的原因（怎麼解除停用）一律寫這裡
- **Tooltip**：包住整個 Field 元件（wrapper `<div>` 不是 disabled 元素，可正常接收 hover）—— 只給補充；欄位的值同時放不下時只出這一個，不疊全文提示（`../Tooltip/tooltip.spec.md`「邊界狀態」）；滑過提示只有滑鼠看得到（`../Tooltip/tooltip.spec.md`：必要資訊不可只靠 tooltip）

### 原生屬性與 mode

未顯式傳 `mode` 時,`disabled` / `readOnly` 原生屬性參與 mode 解析(disabled → `'disabled'`,優先於 fieldCtx.mode;readOnly → `'readonly'`,只輸給 Field 的 `view` / `readonly` / `disabled`);**顯式 `mode` prop 永遠最優先**,不被原生屬性覆蓋(勾選框與開關明寫 `edit` 時例外,見下面「明寫 `mode="edit"`」)。完整 precedence 見「Field context cascade — SSOT」表。

**在 `<Field>` 裡寫原生 `readOnly` 有效**(BL-364):Field 的 `edit`(預設或明寫)只表示「這一欄可以編輯」,控件自己的 `readOnly` 是更窄的限制,照它 —— 例:整組按「編輯」變成表單(`<Field mode={editing ? 'edit' : 'view'}>`)時,編號那一欄寫 `readOnly`,編輯中仍是唯讀;Field 的 `view` / `readonly` / `disabled` 是整欄 / 整組的狀態,照舊蓋過控件的 `readOnly`【明寫 `edit` 也讓 readOnly 生效 = AI 推導 2026-12-10】。同向:MUI [InputBase.js#L329](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/InputBase/InputBase.js#L329)、Chakra [use-form-control.ts#L81](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/form-control/use-form-control.ts#L81)、Ark UI [field-input.tsx#L13](https://github.com/chakra-ui/ark/blob/e09ce9dc7c27b6d14258eca4119f546f2b69b680/packages/react/src/components/field/field-input.tsx#L13)。判定表:`scripts/gates/static/check-field-cascade-resolve.mjs` Check 3。

**明寫 `mode="edit"` 又寫 `readOnly` 或 `disabled`**:Checkbox / Switch 照窄的那個 —— `readOnly` 鎖住、`disabled` 停用【AI 推導:開關一按就生效,寫了鎖住卻點得動,比多鎖一次嚴重】。打字與下拉的欄位(Input / Textarea / NumberInput / LinkInput / Select / Combobox / PeoplePicker / DatePicker / TimePicker)照 `mode`,可以編輯,也不標停用。要能編輯就不要同時寫。

**`readOnly` 與停用同時成立**:照上面的順序是 `'disabled'`(Checkbox / Switch 也一樣)。**唯一例外是 Rating**:仍畫唯讀的精簡版、整塊淡化,依據住 `../Rating/rating.spec.md` 的邊界案例段。

## Error — 正交於 mode

Error 是 boolean prop，獨立於 mode。只在 `edit` 模式下有視覺效果（`border-error`）。
- Error 視覺在 Field（input）層級：紅色邊框 + `aria-invalid`
- Error 訊息在 Form 層級：help text 顯示在 input 下方
- Field 不在尾部放狀態 icon（如 ⚠️）——邊框顏色已經傳達了 error 狀態

Field 經 context 給的 key 是 `invalid`(**非 `error`**);各控件以 `useResolvedFieldInvalid` 合併自身 `error` prop 與 context `invalid`,消費者不需在每個控件手動傳。（`error` 是各控件的公開 boolean prop 與 `fieldWrapperStyles` 內部 cva 軸名。）錯誤 × 滑過 / 聚焦 / 浮層開著怎麼畫 → `field.spec.md`「Field state machine SSOT」。

## Field context cascade — SSOT（2026-06-08）

`<Field>` 透過 context 把欄位狀態流給「所有」子控件，控件**不可各自手刻解析邏輯**，一律消費 `field-context.ts` 的 resolver hook（SSOT，precedence 全庫一致）：

| 流下的狀態 | Resolver hook | Precedence |
|---|---|---|
| size | `useResolvedFieldSize(prop, fallback?)` | prop > Field 明確指定的 size(寫了 `size`、Field 解析出控件偏好尺寸,或 Field 收了所在區域的預設尺寸)> 所在區域的預設尺寸(哪幾種區域、各給哪一檔只住 `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」;控件在那一區的 Field 裡時,Field 已先收了它)> 控件傳的 fallback > Field 預設 md > 表格 surface size(沒有 Field 時;內建型別的格與產品自己寫的 cell 都有)> `'md'`(傳了 fallback 就不接表格尺寸:Switch / Checkbox / SegmentedControl / Slider 傳 `'md'`;區域排在 fallback 之前,所以 Button 這類傳 `'md'` 的在區域裡也收區域給的那一檔) |
| disabled | `useResolvedFieldDisabled(prop)` | prop > fieldCtx.disabled > false |
| mode | `useResolvedFieldMode({ mode, disabled, readOnly })` | 顯式 mode prop(勾選框與開關明寫 `edit` 時例外)> 有效 disabled→`'disabled'` > fieldCtx.mode 是 view / readonly / disabled > readOnly > `'edit'`(Field 的 `edit` 不蓋控件的 readOnly,見「原生屬性與 mode」) |
| variant | `useResolvedFieldVariant(prop)` | prop > fieldCtx.variant > `'default'` |
| error/invalid | `useResolvedFieldInvalid(prop)` | prop OR fieldCtx.invalid |

**precedence 關鍵**：顯式 prop 永遠最優先（故 DataTable cell 顯式傳 mode/size → 完全不受 context 影響）；其次「有效 disabled」（prop 或 `<Field disabled>`）強制 `'disabled'` 完整 chrome（對齊 MUI FormControl:[FormControl.js#L293](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/FormControl/FormControl.js#L293)）。`<Field disabled>` 只設 `ctx.disabled=true`、`ctx.mode` 仍是 `'edit'`，故控件**必須讀 disabled 而非只讀 mode**，否則 `<Field disabled>` 失效。

### 哪些元件吃 `<Field disabled>` cascade（一致判斷標準）

判準 = **「這個元件是不是承載／編輯一個欄位值的互動控件？」**（同 MUI FormControl 的 cascade([FormControl.js#L293](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/FormControl/FormControl.js#L293))、Ant `Form disabled` 只管表單控件([form/index.en-US.md#L73](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/form/index.en-US.md#L73))）：

- **承載欄位值的互動控件** → 完整 cascade（disabled + 有 view 態者含 mode）：Input / NumberInput / Textarea / LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker / Switch / Checkbox / RadioGroup / Slider / SegmentedControl / Rating / FileUpload。
- **欄位內的展示元素**（Avatar）→ 跟隨 `<Field disabled>` / `<Field mode="disabled">` **變淡**（視覺一致），用 fieldCtx 存在性 scope（DataTable cell 無 fieldCtx → 不影響）。
- **從欄位裡打開的面板**(Popover、Dialog、Sheet)裡的這些控件 → 一樣跟著:唯讀或停用的欄位裡打開的面板,勾選、上傳、滑桿、分段都不能改。user 2026-12-25 在前後對照裡選「面板跟著不能改」。
- **獨立 action 元件**（Button）→ **不**自動 cascade；由 consumer 自控 `disabled`（MUI Button 同樣不讀 FormControl([Button.js](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Button/Button.js))）。

注：第一類都響應 `<Field mode="view"/"readonly">` 與 `<Field disabled>`；沒有輸入框的那幾種顯示什麼見上方「Mode」。**group 控件（Checkbox/RadioGroup/Switch/SegmentedControl）平常不畫欄位外框，仍一律經 resolver hook 解析**（gate Check 1b/2 強制）。

**機械強制**：`scripts/gates/static/check-field-cascade-resolve.mjs`（required CI,配對測試 `scripts/tests/gates/static/test-check-field-cascade-resolve.mjs` 證明它會紅）—— 消費 `fieldWrapperStyles` 的控件若散落手刻 `fieldCtx?.{disabled,mode}` 解析（而非走 resolver hook）= fail。

## Size — 與 Button 對齊

| Size | 高度 token | Tailwind | 字體 |
|------|-----------|----------|------|
| `sm` | `--field-height-sm` | `h-field-sm` | text-body |
| `md` | `--field-height-md` | `h-field-md` | text-body |
| `lg` | `--field-height-lg` | `h-field-lg` | text-body-lg |

高度使用 `--field-height-*` semantic token（rem 單位），與 Button 共用同一組 token，同 size 的 Field 和 Button 並排時高度一致。

## 寬度軸(width: fill / hug)— 正交軸(2026-07-08 user 拍板 hug 的寬度定義,原話見本節「定義(user verbatim)」那句〔UD-J03〕—— 2026-07-14 commit `9b7234bdf` 記為逐字,對話原文已查不到;2026-11-15 加數字 = 固定寬)

Field 家族 wrapper 的寬度軸,與 mode / variant / size / error 全部正交:

| width | 行為 | 何時用 |
|-------|------|--------|
| `fill`(default)| `w-full` 填滿容器 — 原行為,零回歸 | 表單一律用它,標題在上或在左都是【AI 推導 2026-12-27】;DataTable cell |
| `hug` | `w-fit max-w-full` 依內容收縮 | 跟別的東西排在同一行、值很短、不需要跟上下的欄位對齊時(例:標題下方那一排的類型與狀態、工具列的版本選擇)【AI 推導 2026-12-27】;平常像純文字、點了才變輸入框 → `InlineEdit`,撐滿,見 `../InlineEdit/inline-edit.spec.md`【分界為 AI 推導 2026-12-22】 |
| 數字(px)| 固定寬:行內 `width: Npx` + `max-w-full`(cva `fixed`,窄容器裡仍不超出容器) | 工具列 / 篩選列 / 併排欄位組(FieldControlGroup)裡「要固定寬」的那一格,例如國碼下拉 88、篩選欄位 160 |

**定義(user verbatim)**:hug 寬 = value 寬 + 其中各元素寬 + 彼此間距 + field 內部 padding —— **框線、互動、樣式全部不變,只有寬度變**(就是一般 field 把寬度改 hug)。`max-w-full` 保證窄容器不溢出(`min-w-0` + truncate 照常)。

**數字 = 固定寬**(2026-11-15;user 2026-11-11 回覆「尺寸:甲」,甲 = 決策頁選項原文,AI 擬、user 選:「輸入框、下拉需要固定寬時也用 width 填數字。」):一律是 px;不用 `className` 寫寬度。consumer 明寫的 `style.width` 仍勝過它。全 DS 尺寸參數的命名規則住 `ds-canonical/references/props-naming.md`「尺寸參數」。

| 控件 | `width` 收什麼 |
|---|---|
| Input / Select / PeoplePicker 單選 / DatePicker / DatePicker.Range / TimePicker | `FieldWidth` = `'fill'` / `'hug'` / 數字(TimePicker 也收 `width` 是【AI 推導 2026-11-15】) |
| Combobox / PeoplePicker 多選 | `'fill'` / 數字(一次放好幾個值,見下方「裝好幾個值的欄位不收 `hug`」) |
| NumberInput / LinkInput | `'fill'` / 數字(依內容寬會隨輸入跳動、目前沒有情境,不開【AI 推導 2026-11-15】) |
| Textarea | 不收(多行輸入一律撐滿) |

- **實作只有一份**:所有收 `width` 的控件一律經 `field-wrapper.tsx` 的 `fieldWidthVariant` / `fieldWidthStyle`。Input / NumberInput / LinkInput 的 HTML 原生 `width` / `height` 已從型別拿掉(對文字輸入沒有作用,寫了不報錯也不生效)。這兩支沒有公開出口:產品自己寫的控件,寬度由產品給在自己的外框上。
- **裝好幾個值的欄位不收 `hug`**(Combobox、PeoplePicker 多選)【AI 推導 2026-12-27;Element Plus 的 Select 從 2.5.0 起預設也是整排寬 <https://element-plus.org/en-US/component/select>】:值有幾個會變,放不下又要收成「+N」,依內容寬就有時貼齊內容、有時不貼齊。寫 `width="hug"` 型別會報錯;執行時還是拿到(JavaScript、繞過型別)就當 `fill`。工具列、並排時給數字;要靠內容決定寬的那一塊,欄位照樣寫 `fill`,由外層收縮。
- **`hug` 何時不用**:表單(上表 `fill`)、DataTable cell(naked 已 `!h-full` 滿格,cell 寬由 column 管)
- **欄位內搜尋讓位不改欄寬**:可搜尋欄位打開時,用文字畫的值讓位給搜尋框,原本的寬留在那一格 —— hug 欄位打開前後、打的字沒超過那段值之前欄寬不變,打的字比值寬才跟著長。單選、多選(只選「不限」、PeoplePicker 多人只選 1 位的名字)同一條(規則 `../SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」、`../PeoplePicker/people-picker.spec.md` §C;單選實作 `../Select/select.tsx` `CustomSelectTriggerContent`;閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs`)。
- **一排怎麼分寬由使用端決定,欄位只保證給它多寬就完整顯示多少**【AI 推導 2026-12-27】:欄位不看旁邊放了什麼。標籤與多人欄只跟外層說「最少放得下最寬的一個加『+N』」;外層寫了 `min-w-0` 就照外層,可以壓得更窄。分到的寬裡,標籤與頭像放不下的收成「+N」,不切半、不壓箭頭(`../Combobox/combobox.spec.md`「單行溢出」);收了幾個都一樣跟外層要「全部露出來」的寬,露幾個不會回頭改分到的寬。使用端怎麼寫:
  - 標題預設先縮到 160px;標題本來就比 160px 短時,留它自己的寬,欄位先把標籤收進「+N」(AI 建議、user 2026-12-26 看過圖採納,原話「這兩件都可以嗎？可以」)。最小寬由使用端照 `../../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」的「下限」寫:越小越好,縮到那個寬還看得懂就好,每個地方可以不同;沒有特別理由用預設的 160(`flex-1 min-w-40`)。
    - 已知很短的標題 → 寫它自己的短下限,或 `shrink-0` 照自己的字寬;不要照抄 `min-w-40`(會被撐到 160px)。
    - 沒寫的標題,元件不替它保寬(0.1.0-beta.167 也是)。
    - 照這幾條寫、裝欄位的那一排也寫 `min-w-0`(下一條;標題跟欄位放同一組時看再下一條),整排超過 300px 時箭頭都留在框內;更窄時,標題留住最小寬(量的是 160)之後剩的寬放不下欄位,箭頭仍可能跑出外框(0.1.0-beta.167 也會),沒照寫的也一樣【AI 推導 2026-12-27】。
  - 標題旁邊放一小排欄位 → 標題照上面寫,裝欄位的那一排寫 `min-w-0`、不寫 `flex-1`:標題先讓到自己的下限,欄位才收,整排不凸出。**兩邊要一起寫**:只寫小排的 `min-w-0`、標題只有 `min-w-0 truncate`,標題會被壓得比 0.1.0-beta.167 窄,右邊還空一塊。那一排寫了 `flex-1` 就跟標題平分,標題還有得讓時欄位已經收成「+N」;多選給數字寬最穩【AI 推導 2026-12-27】。
    - 要欄位盡量不收 → 標題照寫 `flex-1`,最小寬寫到這個情境還看得懂的最短,不得是 0(`../../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」的「下限」):標題縮到那裡,欄位才收;有空位時標題佔掉空位,欄位靠到右邊。
    - 標題只有 `min-w-0 truncate`、那一排什麼都沒寫 → 瀏覽器讓兩邊照比例一起縮,標題還有得讓,欄位就先收成「+N」【AI 推導 2026-12-27】。
  - 標題跟欄位放同一組、旁邊還有另一組欄位 → 裝標題的那一組**不寫 `min-w-0`**(可以寫 `flex-1`),另一組照寫 `min-w-0`。裝標題的那一組寫了 `min-w-0`,窄的時候會被壓到比裡面的東西還窄,疊到旁邊那一組上:標題照上面寫、兩組都寫 `min-w-0`,整排 320–400px 疊 8–44px(0.1.0-beta.167 不疊);不寫時量 320–900px,兩組不疊、整排不凸出【AI 推導 2026-12-27】。
  - 旁邊有填滿寬的欄位時,固定寬那一欄 → 一起寫 `shrink-0`;只寫 `width={160}` 會被壓到 114(0.1.0-beta.167 也一樣)【AI 推導 2026-12-27】。
  - 兩組檢視的標籤或人員並排 → 各自外面包一層、給寬;兩組會平分寬,不給寬時放得下也可能收成「+N」【AI 推導 2026-12-27】。
  - 並排的水平表單欄 → 每一欄都寫 `flex-1 min-w-0`。都不寫寬時,寬由內容決定,多選欄會比 0.1.0-beta.167 少露 1–2 個;寫了之後量 2,160 格,沒有一格變少【AI 推導 2026-12-27】。
  - 裝欄位的外層 → 不要寫 `shrink-0`;用 `w-fit` 時加 `max-w-full`,最大寬不要比整排還寬。欄位最少要放得下最寬的一個加「+N」,外層不准縮就會凸出去【AI 推導 2026-12-27】。
  - 外層的寬由內容決定(自動寬的表格、`auto` 或沒寫 `minmax(0, …)` 的格線、`w-fit` 的一塊)→ 給欄位數字寬,或給外層寬度(格線寫 `minmax(0, 1fr)`);不給的話,放不下時會比看起來的空間早收成「+N」【AI 推導 2026-12-27】。
- Benchmark(M22):shadcn v4 SelectTrigger 預設 `w-fit`(https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L39)/ Radix Select Trigger intrinsic sizing(https://www.radix-ui.com/primitives/docs/components/select)

## Focus 行為

`<input>` / `<textarea>` 在滑鼠點擊和鍵盤 Tab 時都觸發 `:focus-visible`(瀏覽器的啟發式,不是規範,https://drafts.csswg.org/selectors-4/#the-focus-visible-pseudo;Chromium / Firefox 連唯讀文字框也算),單靠 CSS 無法區分。

**可編輯文字輸入(edit / naked mode 的 input / textarea)**:統一 `border-primary`（1px），不加 ring、不加粗;滑鼠點與鍵盤都亮。驗證錯誤時維持紅框。

**可編輯的下拉類(關著時看不到游標)**:同樣是邊框轉主色。驗證錯誤時邊框維持紅,改由全域焦點框表示鍵盤停在哪 —— 規則住 `./field.spec.md`「Error × focus 疊加 canonical」。

**readonly(可聚焦但不可編輯;哪些控件算,只列在 `ds-canonical/references/focus-canonical.md` 規則二「唯讀的 Field 控件」列)**:**長相**與可編輯態同一種 —— 欄位邊框轉主色 1px(靜止時是 1px 透明邊框,轉色不會有位移);**只在鍵盤聚焦時畫,滑鼠點不變**(2026-11-11 user 逐字:「確認 polaris真的就是這樣的話那就照你建議」)。完整規則與來源 owner = `ds-canonical/references/focus-canonical.md` 規則二「唯讀的 Field 控件」列,本段只記落地:
- **滑鼠點 = 不變**:點欄位、點它的標籤、點過再只按 Shift、Tab 進來後再用滑鼠點一下,外框都維持透明。點過之後真的按了鍵(方向鍵等)→ 照鍵盤畫(與按鈕「滑鼠點不畫、之後按鍵就畫」同一條,`focus-canonical.md`「什麼時候畫(真焦點)」)【AI 推導:user 定的是「滑鼠點不變、Tab 才出」,點過再按鍵算哪一邊沒有原話,依全 DS 同一條判準】。
- **鍵盤進來 = 恰好一個指示器**:焦點在欄位自己(唯讀觸發器 / 三兄弟 / NumberInput 值框)或裡面的唯讀文字框(Input)→ 欄位邊框轉主色;焦點在欄位裡**自己會畫框的東西**(LinkInput 的連結、PeoplePicker 的頭像)→ 它自己的全域 2px 外描邊,欄位邊框**不亮**。
- **停著焦點時值被清空 = 焦點不掉**:Input / Textarea / LinkInput / PeoplePicker 唯讀又沒有值時本來沒有停點;焦點還在裡面、值就被清空時照樣畫「-」,停點留到焦點離開為止,之後才照原本的規格沒有停點(不然焦點掉到頁首,鍵盤使用者要從頭來過)。不會因此多一站 Tab。停著時名稱、說明、錯誤、必填照有值時接給讀屏;每一種欄位停著時從唯讀換成編輯,焦點都跟到編輯的停點(只認自己這一格,不交給旁邊的東西),面板不打開;換成停用就沒有停點;多選選人拿掉停著的那個人,焦點到框裡剩下的第一個人。框在清空的當下就是純顯示的高,離開時不再變(離開才縮的話,下面的按鈕會在按下去的那一刻移走、按不到)。實作 `field-context.ts#useHeldStop`,閘 `escape-and-focus-contract-invariant.mjs` F-locked-value-swap。
- **換成唯讀 / 停用外殼,`id` 照帶**(BL-414):有原生輸入或觸發欄位的控件(Input / Textarea / NumberInput / LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker / Checkbox / Switch)三種狀態都剛好一個元素帶同一個 id(自己的 `id` > Field 的;一格放一組控件時 Field 的 id 只給第一個,`./field.spec.md`「一個 Field 放一組控件」),`<FieldLabel>` 的 `for` 與錯誤摘要的 `#id` 連結才不會指空。Slider、Rating、選項群組不帶:它們靠 `aria-labelledby` 命名,帶了會搶走同一格裡輸入框的 `for`。閘:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(五)。
- **機制**:`field-wrapper.tsx` readonly compound。唯讀文字框滑鼠點時瀏覽器也判 `:focus-visible` 成立,由 `lib/pointer-focus-guard.ts` `installReadonlyPointerFocusGuard` 在「焦點是指標給的」時掛 `data-pointer-focus`、CSS 據此不畫(document 層一支,所有唯讀欄位共用、元件端零接線;認唯讀靠最近的控件宿主 `data-field-mode="readonly"`)。
- **不在此列**:DataTable 試算表模式的格游標(滑鼠點唯讀格照樣移游標,`../DataTable/data-table.spec.md`「試算表模式(`spreadsheetMode`):點格、焦點框、區間色」);`mode="view"` 純顯示與 InlineEdit `editable=false` 本來就不可聚焦。
- **WCAG**:2.4.7 只要求**鍵盤**焦點可見(https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html),鍵盤 Tab 時的 1px 主色邊框保留,所以合規。
- **閘**:`scripts/gates/browser/readonly-focus-pointer-invariant.mjs`(16 個唯讀欄位 × 滑鼠點 / 點標籤 / Tab / 點過按鍵,+ 同頁可編輯欄位滑鼠點仍亮)。

## 點擊與游標原則

### 點擊穿透

Field 內部所有不會觸發獨立 action 的元素必須 `pointer-events-none`，讓點擊穿透到底層的 input/select，確保使用者點擊 Field 內任何位置都能 focus/activate。

穿透（`pointer-events-none`）：startIcon、ChevronDown 下拉箭頭、tag 文字區域。
不穿透：endAction（clear、toggle password）、tag dismiss button——這些有自己的 action。
外框自己的內距與邊框底下沒有 input 可以穿透:可打字的控件改用 `field-wrapper.tsx` 的 `focusFieldInputFromChrome` 把點擊交給輸入處(`../Input/input.spec.md`「點外框 = 點輸入處」)。

### 游標指引

可點擊的元素必須有明確的 cursor 變化：
- endAction、dismiss button → `cursor-pointer`
- input / select → `cursor-text` / `cursor-pointer`（原生行為）
- 編輯中的下拉(Select、Combobox、選人)裡的標籤 → 跟外框一樣 `cursor-pointer`:按下去是開關清單。欄位內可以打字的那一格照舊 `cursor-text`;產品用 `tagRenderer` 自己畫的標籤由產品寫【AI 推導 2026-12-27】
- disabled → `cursor-not-allowed`

### 點欄位開關浮層、清除 ×、打開時焦點去哪 → `field-interaction.spec.md`(2026-12-12 抽出,獨立 SSOT)

點欄位任何地方開關浮層、一鍵清空 ×、打開時焦點去哪,住 `field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」(本檔不重述)。

## Icon 色彩原則

跨元件統一規則（詳見 `item-anatomy.spec.md`）：**icon 代表內容/類別 → 與 label 同色；icon 純指示方向 → fg-muted（neutral-7）。**

Field 內的具體套用：
- **startIcon**（Search、Calendar）：`fg-muted`——指示 field 用途，不是 value
- **ChevronDown 下拉箭頭**：`fg-muted`——指示可下拉
- **Search 後綴**(字打在欄位裡的欄位打開時取代箭頭,見下方「下拉箭頭」段):`fg-muted`——指示欄位現在是搜尋框
- **代表 value 的 icon**（如狀態 icon）：**foreground**——icon 本身就是 value 的一部分
- **disabled 時**：所有 icon 統一 `fg-disabled`

## startIcon

左側靜態 icon，輔助使用者理解 input 的用途（如 Search icon）。屬於 input 的視覺提示，不屬於 value。
- 顏色 `fg-muted`（disabled 時 `fg-disabled`）
- `aria-hidden`——純裝飾
- 命名與 Button 的 `startIcon` 一致
- 描述「這一筆是什麼」的前置節點(例:表格標題格的類型圖示)用 Input 的 `startContent`(同一格、只在顯示狀態畫、打字狀態不畫;規則 → `../Input/input.spec.md`「startIcon 的使用場景」末段)

## 下拉箭頭（Select / Combobox）與類型身份 indicator

Select / Combobox 的 ChevronDown、DatePicker 的 Calendar、TimePicker 的 Clock = **類型身份 indicator**(「這是什麼欄位」)(2026-06-26〔UD-J04〕;查無 user 原話,AI 推導,BL-269):

- **edit 顯示**:`fg-muted`;**readonly:不顯示 indicator**(純值、不可開下拉,箭頭會誤導);**disabled:`fg-disabled`**(對齊原生 `<select disabled>` 的灰示箭頭)。Carbon 的唯讀指引同向:拿掉或弱化圖示([read-only states](https://www.carbondesignsystem.com/building-blocks/core/patterns/read-only-states))
- 不可互動(`pointer-events-none`)——下拉由 select 元素本身觸發
- **字打在欄位裡的欄位,打開時箭頭換成 Search**(2026-12-09 user 選「打開時換成搜尋圖示（建議）」):Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'` 打開時,這格就是搜尋框,同一格、同 `fg-muted`、同大小、`aria-hidden`(開關由欄位的 `aria-expanded` 念);關上換回 ChevronDown
  - **只聚焦、沒打開不換**(關著時欄位還不是輸入框);換圖不轉、不做轉場。Ant Design 也是打開才換、聚焦不換(<https://github.com/ant-design/ant-design/blob/bf7ab6fd4f786344d96bc8b818e14bdb09150522/components/select/useIcons.tsx#L76-L84>)
  - 點它跟點欄位一樣(`field-interaction.spec.md`):這幾種開著點不關,朝上的箭頭會說「點這裡收起」、說的是做不到的事 —— 換掉箭頭就是為了這個。這**不是**箭頭換方向(`../../patterns/element-anatomy/item-anatomy.spec.md`「Chevron 方向慣例」禁的是上下兩個箭頭互換)
  - 其他欄位照舊:浮層內搜尋(浮層裡已有搜尋圖示)、不能打字的,箭頭照舊轉;DatePicker / TimePicker 的日曆、時鐘不轉也不換;載入中照現行(轉圈在 indicator 左邊)
  - 閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` I 列
- **Cell(naked variant)**:**view 態零恆顯 indicator**,可以編輯靠滑過的外框表達;`showDisplayEndIcon` 的 opt-in、LinkInput 的例外與世界級對照住 `field.spec.md`「L6 Cell trigger indicator」。edit 態照上面的表單規則
- locked(readonly/disabled)wrapper 並設 `aria-disabled`(disabled 時)——styled-disabled 非原生元素需明告 AT inactive,亦使 axe 正確套用 WCAG 1.4.3 inactive-UI 豁免
- clearable 出現 × 時(何時出現、按了怎樣 → `field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二):clear X 在左，ChevronDown 在右(DatePicker 的 Calendar、TimePicker 的 Clock 同)。全 DS 同一顆 `field-clear-button.tsx` `FieldClearButton`(清空前把焦點交給欄位);PeoplePicker 轉發 Select / Combobox
- **LinkInput** 沒有類型身份 indicator:值的前綴圖示 `icon` 是值的一部分、在連結裡跟字同色(`../LinkInput/link-input.spec.md`「值的前綴圖示」)。開了 `clearable` 時,打字狀態框裡有字 × 在輸入框右側、按了只清草稿;連結狀態不出 ×,右側是 Pencil(同檔「可清除(clearable)」)
- **右側元素(clear / chevron / calendar / clock)右緣水平內距 = `--field-px`(12px,SSOT `tokens/uiSize/uiSize.css`),edit / readonly / disabled / view 全 mode 一致**(跟 Input 一致)。**tag 模式特例**:左側內距用四邊等距公式 `(field-height − 2px − tag-height)/2`(sm 3 / md 3 / lg 5;SSOT `field-wrapper.tsx` `fieldTagInsetX`)貼齊 tags、會吃掉右緣,故 tag 容器(含 readonly/disabled)**必 re-assert `paddingRight: var(--field-px)`** 對齊 edit,漏接箭頭右緣就會偏移
- **多行(Combobox tag wrap)垂直對齊**:tags 換行、容器動態變高時,右側 chevron **鎖第一行 tag 中線**(非整體置中)——容器 `items-start` + `ItemSuffix self-start` + `style={{ height: tagHeight }}`(sm 20 / md+lg 24)。同 item-anatomy「列後面的東西:三個位置」的列尾(沒有說明的列 → 對第一行);edit / readonly / disabled 全 mode 一致
- **Tag 自己的 y**(2026-09-15 像素實測;原則正本 = `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」,這裡是它的內距版):
  - **單行**:wrapper `items-center` 把 Tag 置中在內高裡,上隙 = 下隙 = sm 3 / md 3 / lg 5。Combobox 每個 Tag 外的量測 wrapper 必須是 flex 容器:區塊盒的高度由欄位行高(21px)決定,sm 的 Tag(20px)會沿基線沉底
  - **wrap**:上下內距 = 同一個公式 `fieldTagInsetY`(3/3/5),**不是**寫死的 `py-1`;第一行 Tag 的 y 恆等於單行的 y,切換 wrap 不位移,第二行起以 gap 往下排。wrap 總高 = 2px 邊框 + 2×內距 + 列數×Tag 高 + (列數−1)×4px,1 列時 = 尺寸 token。view(cell 內 showDisplayEndIcon)與 edit/readonly/disabled 同一套
  - **表格自動行高的格內 Tag 區**(單選標籤 / 多選 / 多人;BL-045):整區只佔第一行 —— 上下各收 (第一行高 − Tag 高) ÷ 2,檢視的第一行 = 格子的第一行盒 `--table-first-line`、編輯的第一行 = 編輯框框內一行字(盒高 − 2 × 框寬);單列與換行第一列都在第一行中線、列距不變、不把列撐高、進編輯不位移(`field-wrapper.tsx` `nakedCellTagAreaInsetView` / `nakedCellTagAreaInsetEdit`;規則 = `../DataTable/data-table.spec.md`「四、行高模式」第一行規則)
  - 閘:`scripts/gates/browser/tag-field-vertical-inset.mjs` I1–I4、格內 `data-table-invariants.mjs` I14 / I1–I4

## Select 顯示模式

Select 支援兩種顯示模式（`display` prop）：

| 模式 | edit | readonly / disabled | 適用場景 |
|------|------|---------------------|---------|
| `plain`(預設) | 純文字 + ChevronDown | 跟 Input 一致（純文字 + 標準 padding） | 狀態、類別等文字選項 |
| `tag` | Tag + ChevronDown | Tag + tagPadding | 需要視覺標記的選項（顏色標籤等） |

`plain` 模式可搭配 `startIcon`(代表 value 的圖示,如狀態 icon;2026-05-01 由 `text` 改名 `plain`,rationale 見 `select.spec.md`)。

`selectedItemRenderer` 設定時優先於 plain / tag 預設呈現,且 **4 mode(edit/view/readonly/disabled)共享**(共享 contract (a),見下方)— view 態渲染 renderer 輸出(值內容),無 chrome 無 chevron。

`tag` 模式由自建觸發欄位開 SelectMenu,不分裝置(`../Select/select.spec.md`「單一路徑（不分裝置）」)。右側元素右緣 = `--field-px`(見上方「右側元素」canonical;tag 模式 readonly/disabled 必 re-assert)。

tagPadding 只在有 Tag 時才套用。Placeholder/空值狀態使用 fieldWrapper 的標準 `--field-px`(`px-[var(--field-px)]`)padding，確保文字與邊框有足夠間距。

## endAction（Inline Action）

右側可互動元素，用於操作動作（清除內容、顯示密碼等）。

使用宣告式 API(一顆或陣列;陣列順序 = 畫面左到右,單顆可 `disabled`,規則 `patterns/element-anatomy/inline-action.spec.md`「API 設計」):

```tsx
<Input endAction={{ icon: X, label: '清除', onClick: handleClear }} />
<Input endAction={[{ icon: Eye, label: '顯示權杖', onClick: reveal }, { icon: Copy, label: '複製權杖', onClick: copy }]} />
```

Field 內部用 `<ItemInlineAction>`(`patterns/element-anatomy/item-anatomy.tsx`)渲染,跟 Sidebar / TreeView / DropdownMenu 的 inline action **同一套**。

- 共用規則、Helper 規格與 API 見 `patterns/element-anatomy/inline-action.spec.md`(Field endAction 屬 neutral host 支)
- Field host 自己畫 `endAction` 時必須傳 `size={size}` 給 `<ItemInlineAction>`(field 不在 `RowSizeContext` 內,需明確覆寫);`endSlot` 則由 host 包 `RowSizeProvider value={size}`,slot 裡使用端放的 `ItemInlineAction` / `ItemInlineActionButton` 不傳 `size` 也同一檔(0.1.0-beta.168)

Icon 色彩遵循 Inline Action 統一規則:預設 `fg-muted`,hover 時 `fg-secondary`(`patterns/element-anatomy/inline-action.spec.md`「Icon 色彩」)。

- disabled / readonly 模式不渲染 endAction
- 條件渲染即可——消失後不佔位,input 自然擴展
- 下拉箭頭不屬於 endAction,屬於 Select / Combobox

**特例:Tag dismiss**——Tag 的 dismiss button 滑過底色跟 Tag 同色相,不是中性的 neutral-hover:用 `ItemInlineActionButton` + `hoverBgClassName`(`tag.tsx` TagDismiss)。

**Escape hatch**(10% case config 表達不出時):每 Field host 提供 `endSlot?: React.ReactNode`,規則 SSOT 見 `patterns/element-anatomy/inline-action.spec.md`「Escape hatch」節。

## View — 值呈現(mode="view",Model A;2026-07-16 原 `display` 更名)

每個 Field 元件以 `mode="view"` 渲染分支把 raw value 格式化為純展示輸出(唯一現存 cross-component view primitive 是 PeoplePicker 的 `PersonDisplay`)。**幾何**見上方「軸一 view mode」。

View 的消費者:
- **DataTable cell**:cell-registry 根據 `meta.type` 選對應 Field 元件並傳 `mode="view"`(variant="naked";2026-07-16 cell「disabled」態廢除,鎖定用 `editable:(row)=>false`)
- **InlineEdit view 態**:委派 `<Control mode="view">` 取格式化,幾何由 InlineEdit 外包的 `fieldViewGeometry` 給(見上方「InlineEdit ≠ mode ≠ variant」(a))
- **Field readonly 模式**:內部使用相同的格式化邏輯

**LinkInput / PeoplePicker 預設 view 路徑不包 wrapper**:LinkInput `mode="view"` 預設(`showDisplayEndIcon=false`)= 裸 span/anchor(`fieldDisplayTextClass` + truncate),**不消費** `fieldWrapperStyles` / `fieldViewGeometry` —— 值是可點擊連結,嵌在行內要貼齊;左緣跟包 wrapper 的純顯示一樣齊標籤。PeoplePicker 同(裸 `PersonDisplay`/`MultiPersonDisplay`)。`showDisplayEndIcon=true` 才包 `fieldWrapperStyles(view × resolvedVariant)`,讓格子的 view↔edit 像素對齊。

**`showDisplayEndIcon` 這一族**(Select / Combobox / DatePicker / TimePicker / LinkInput / PeoplePicker)**預設 false**:檢視態只顯示值,跟表格同一方向(`field.spec.md`「L6 Cell trigger indicator」)。AI 建議「維持預設不畫」,user 2026-11-17 回「我把我有意見的部分都留言了，沒意見的部分照你建議」採納。

### null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流)

> **user verbatim**:「table cell 不可編輯的空值,單獨不可編輯的 display 的空值,單獨的 readonly 的空值都用"-";單獨可以編輯的 edit 輸入框的空值則是 placeholder;table cell 內可編輯的 display 的空值就是為空」+「我從頭到尾哪裡有說要用全形的」。

空值符號 = **半形 hyphen `-`(U+002D)**,**非**全形 em dash `—`(U+2014)。分流看 **surface × 是否可編輯 × mode**(SSOT 機械層 = `field-context.ts` `useFieldEmptyDisplay()` + `EMPTY_DISPLAY` 常數 `field-wrapper.tsx`;全 Field family view/readonly/disabled 空值渲染必經此 hook,**禁**直接引 `EMPTY_DISPLAY` 常數):

| 情境 | 判準 | 空值顯示 | 依據 |
|---|---|---|---|
| 不可編輯 — standalone view / readonly | mode ∈ {view, readonly} 且非可編輯 table cell | **半形 `-` + `text-foreground`** | 唯讀資料「此欄無值」明示;Ant ProTable `columnEmptyText` 預設 `'-'`(https://github.com/ant-design/pro-components/blob/master/src/table/Table.tsx)|
| 不可編輯 — table cell(readonly cell)| `surface==='table-cell'` 且 `isEditable===false` | **半形 `-`** | 同上;非可編欄位視同唯讀資料 |
| 不可編輯 — 停用 | mode='disabled' | **半形 `-` + `text-fg-disabled`**,欄位寫了提示字也不畫;例外只有下面「停用時顯示提示字」 | 2026-12-22 user 拍板,verbatim「停用一律畫橫線」;提示字是給填寫的人看的,停用時不能填。Input / Textarea 停用時仍是原生輸入元素(框高、行數、字數計數不變),「-」畫在提示字的位置;`DatePicker.Range` 只填一端時,空的那一端也是 |
| **可編輯** — table cell view 靜止態 | `surface==='table-cell'` 且 `isEditable===true` 且 mode='view' | **全空白 `''`** | 可編輯格空著就是空著(MUI X 同:值為 null 時 `valueToRender?.toString()` 得 undefined、格子不放字,[GridCell.tsx#L322](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/cell/GridCell.tsx#L322)、[#L644-L647](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/cell/GridCell.tsx#L644-L647));表格密集時「-」海 = 視覺噪音。空 editable cell 的 affordance = hover outline(field.spec.md L4),非佔位符 |
| **可編輯** — form / panel edit 輸入框 | mode='edit' 且非 table cell | **native placeholder** | 標準表單輸入提示;「hover 才顯 placeholder」十路查證零家採用,**禁** |
| **可編輯** — table cell edit / focus | `surface==='table-cell'` 且 mode='edit' | **全空白**(DataTable cell 不接 placeholder)| 與上一列「可編輯格空著就是空著」同一條:編輯中的格子也不放提示字 |

收斂式:`surface==='table-cell' && isEditable ? '' : '-'`(可編輯 form edit 走 native placeholder,不經此 hook)。`isEditable` 由 DataTable cell registry 經 `FieldSurfaceEditableProvider` boolean context 注入(standalone / form 無此 context → 預設 false → `-`)。

**readonly native input 兩派統一**(2026-07-08):Input / Textarea 的 readonly **空值** 走 view-span 顯 `-`;readonly **有值** 仍走 native input 保留選取/複製語意;Input 的值放不下時滑過顯示全文(2026-12-22 user「要，滑過顯示全文」,編輯中不出)。NumberInput 非 edit 一律走 span(readonly 的 span 外框照「Focus 行為」仍是 tab stop:`field-wrapper.tsx#readonlyTabStopProps`)。

**「有值」怎麼判**:uncontrolled(只傳 `defaultValue`)同樣算有值 —— 以 `useControllable` 的 resolved value 為準(打字會寫回,`form.reset()` 歸位**現在的** `defaultValue`:切過檢視、換過 `defaultValue`、或在換畫面的同一次更新裡送都算;被取消的 reset 不算),切 view / readonly 後跟畫面上原本的值一致;controlled 照傳進來的值。

**空值符號顏色**(2026-07-09 user 拍板〔UD-J02〕verbatim「「-」代表的是不可編輯只拿來供檢視的值所以應該跟readonly 的value同樣顏色吧」):不可編輯「-」= `text-foreground`(同 readonly value 色,非 placeholder 提示的裝飾語意);disabled → `text-fg-disabled`(M24)。SSOT helper = `field-context.ts` `fieldEmptyColorClass(resolvedMode)`,全 Field family view/readonly/disabled 空值 span 消費(禁散寫 `text-fg-muted`)。

**例外表**(唯一去處,禁散落各元件 spec):
- **boolean** → 可改時是沒勾的控件;檢視 / 唯讀 = 叉圖示(上方「Boolean / 單選控件的 readonly」)
- **Rating 未評分** → 唯讀「★ 0」(`../Rating/rating.spec.md`「邊界案例」)
- **可以改的 InlineEdit 檢視態** → placeholder,沒給就空白(`../InlineEdit/inline-edit.spec.md`「空值」)
- **停用時顯示提示字** → `showPlaceholderWhenDisabled`,有提示字的欄位都有,預設關(user 2026-12-29「我覺得應該要讓消費者有合理理由是可以客製化placeholder」)。打開後,停用又沒有值時畫欄位自己寫的 `placeholder`、`text-fg-disabled`,不畫「-」;`DatePicker.Range` 空的那一端各畫自己的。唯讀、檢視、表格格不變。單行欄位放不下就截斷、不折行、不超出框,滑過由整個欄位出全文(同值,`../../patterns/element-anatomy/truncated-text.spec.md`「消費者變異點」);Textarea 照常折行。提示字說得出為什麼還不能填才打開(「請先選擇專案」);「選擇里程碑」這種只教人怎麼填的照舊畫「-」【AI 推導】。沒寫 `placeholder` 照舊畫「-」,不拿元件的預設字(「選擇…」「YYYY/MM/DD」)來用【AI 推導】。**打開的那一處寫一句理由**(`@ds-misuse-allow: <理由>`,同一行或緊接的上一行),沒寫時產品的檢查會擋(`check_consumer_app_invariants.sh` C38)。

### DataTable 整合

DataTable 根據 column 的 `meta.type` 自動選擇 Field 元件(以 `mode="view"` 渲染):

```tsx
// 自動渲染——不需要手寫 cell
col.accessor('price', {
  header: 'Price',
  meta: { type: 'currency', prefix: '$' },
})

// 客製化——有自訂 cell 時完全跳過 type → Display
col.accessor('status', {
  header: 'Status',
  cell: (info) => <MyCustomBadge status={info.getValue()} />,
})
```

兩者可在同一張 table 混用。

## 共享 contract(2026-05-12 Stream C — Selected renderer / Placeholder vocabulary / Cell surface)

**(a) Selected value renderer**:rich display(avatar+name/icon+label)元件**必**提供 consumer renderer slot,**view/readonly/disabled/edit** 4 mode 共享同一 renderer(禁 edit-only)——同一 value identity 不可因 mode 改變而丟失 renderer 資訊。renderer 輸出屬「值內容」,view 態照常渲染(與 affordance 的分層見 `field.spec.md` L6)。現況:`Select.selectedItemRenderer` 4 mode 全接;PeoplePicker 走 `PersonDisplay`+`MultiPersonDisplay`+`Combobox.tagRenderer`;`Combobox.tagRenderer` / `renderHiddenTag` 4 mode 全接,只有 edit 收得到 `onRemove`(其餘是 `undefined`,`<Tag>` 就不畫 ×;停用時要變灰由 renderer 讀 `state.mode`)。

**(b) Placeholder vocabulary**(3 props 對 3 UI state,**不可混用**):
- `placeholder` — trigger empty(沒選值,例「請選擇人員」)— 空值時告訴使用者「這格要選什麼」,選了就消失
- `searchPlaceholder` — search input hint(例「搜尋人員…」)— 下拉裡的搜尋框還沒打字時的提示
- `emptyText`/`noResultsText` — filtered menu 無結果(例「沒有人員」)— 篩完一筆都不剩時清單位置顯示的文案

**禁**:wrapper 把 `emptyText`(search-empty)接到 trigger-empty。trigger empty 只有 `placeholder` 一個名字(Combobox 預設「選擇…」);舊名 `emptyPlaceholder` 2026-11-15 移除、改寫 `placeholder`,hook `post_edit_contract_dispatcher.sh`(lib `_field_controls_contracts.sh`,contract b)擋它寫回 DS 元件程式。

**(c) Cell surface metrics**:Field family 在 cell 內**禁** hardcode padding:值的左緣 = 格子左緣 + `--table-cell-px`,控件再加一份(舊例 `tagAreaPaddingLeftPx` 的 8px)就重複算。控件要知道自己在哪裡,用 **`FieldSurface` context** 顯式判斷(`useFieldSurface()` → `'form' | 'toolbar' | 'table-cell' | 'inline-edit'`),不用 `variant === 'naked'` 猜;`table-cell` 由 `cell-registry.tsx` 的 `FieldSurfaceProvider` 自動套,`inline-edit` 由 InlineEdit 自己套。`--table-cell-px/py` 是 DataTable 的值(`data-table.css`),**不**升 `tokens/layoutSpace/`。Hook `post_edit_contract_dispatcher.sh`(lib `_field_controls_contracts.sh`,contract c)寫入當下擋。

**(d) View×default = edit 幾何減 chrome 與左內距**:規則、實作與閘見上方「軸一 `view` mode」;InlineEdit read↔edit 零跳由 `fieldViewGeometry` 外包補位。(hook `_field_controls_contracts.sh` 的 contract (d) 是 field-px token 檢查,不是這一條。)

**(e) View typography canonical**(2026-05-14 user I2):Field family view path **必** consume `fieldWrapperStyles` size variants typography token — `sm/md → text-body`(14px line-height 1.5)/ `lg → text-body-lg`(16px)。不包 wrapper 的裸 span(LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker 的預設 view)沒寫字級就會吃外層的字級,所以**必**套 helper `fieldDisplayTextClass`(PeoplePicker 也在內是【AI 推導 2026-11-16】)。機械鎖:`scripts/gates/browser/field-view-font-size-invariant.mjs`(六個元件 × `showDisplayEndIcon` 兩值 × 三種 size × 有值 / 空值);同一支也原樣畫 8 則四模式範例,量 view 字級 = edit 字級。

## 字數計數(`maxLength` / `showCount`;2026-11-26,本段是唯一住所)

Input / Textarea 開 `showCount` 時顯示字數(`../Input/input.spec.md`、`../Textarea/textarea.spec.md` 與 `./field.spec.md` 的說明 slot 只指過來)。

- **位置**:畫在 Field **說明那一行的右端** —— 說明在左、計數靠右;說明換行時計數停在第一行的右端。**沒有說明時那一行只有計數**(一樣靠右)。錯誤說明照舊在下一行;不佔標籤行的右端(那是 `./field.spec.md`「Field 次要 action 的預留位置」)。不在 Field 裡時,控件自己在框下 4px(= Field 欄內 `gap-1`)畫同一行(只有計數)。純顯示(`mode="view"`)與表格格(naked)不畫。出處:user 2026-11-26 第五輪決策卡 C7 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」(選項是 AI 擬的);Material Web 同一個位置(<https://raw.githubusercontent.com/material-components/material-web/main/field/internal/field.ts>)。
- **長相**:有上限「12 / 100」、沒有上限「12」,四位數以上加千分位;字級與顏色 = FieldDescription(停用 `text-fg-disabled`,`./field.spec.md`「樣式規範」表);數字等寬(`tabular-nums`),打字時寬度不跳;說明 ↔ 計數 = `gap-x-3`【AI 推導 2026-11-26:沿用 DS 既有值】。**超過上限**(下一條)時計數改錯誤色(`text-error-text`),格式不變(「120 / 100」);停用優先,唯讀不變色(使用者改不了,不報錯)。
- **上限與超過上限**(BL-139 乙;出處:user 2026-12-01「…然後決策頁其他的部分照你建議」,這一題的建議是乙「兩種都給,預設擋住,產品可開『可以超打』」,選項與建議是 AI 擬的):
  - **上限** = 控件的原生 `maxLength`(不另開數字參數,命名照 HTML)。
  - **預設擋住**:`maxLength` 交給原生欄位,打到上限擋住不能再打,貼上的字超過會被截掉(Material Web <https://raw.githubusercontent.com/material-components/material-web/main/textfield/internal/text-field.ts>、Carbon <https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/TextArea/TextArea.tsx>、Polaris <https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/TextField/TextField.tsx> 同)。
  - **可以超打**(`allowOverLimit?: boolean`,預設 `false`;Input / Textarea):`maxLength` 不交給原生欄位,貼上的字整段進來、可以繼續打,使用者自己刪到上限以內 —— 給「先貼再刪」的欄位(活動說明、從文件貼進來的摘要)。GOV.UK Design System(<https://github.com/alphagov/govuk-design-system/blob/bf8032fa75e1b9194913a4c02a7453d8454d458b/src/components/character-count/index.md#L38>)、GitHub Primer(<https://github.com/primer/react/blob/013ab3078785ee90afe8a7562576fe0a26001b96/packages/react/src/Textarea/Textarea.tsx#L61-L64>)是這一派;Ant Design 兩種都給(<https://github.com/ant-design/ant-design/blob/db85db4dd90eafac0d4f3847e591b84a00c61265/components/input/index.en-US.md#L96-L104>),DS 照它的形狀。
  - **超過上限**(字數 > 上限,只在可編輯的框):打超過、或外部給的值本來就超過(原生 `maxLength` 不截程式給的值),**同一個狀態只有一種樣子**。計數當下變錯誤色(即時回饋,不是錯誤訊息);紅框 + 錯誤說明「超過上限 N 字」照 DS 驗證時機,**離開欄位**(或送出)時才出現,開始編輯就收掉,再離開再驗(`./form-validation.spec.md` 規則 1 / 2 / 5 / 6 與「Submit 驗證」)。GOV.UK、Primer 打超過當下就紅框,DS 不跟(DS 自己的驗證時機先於外部)。
    那一行在 Field 裡畫在 Field 的錯誤區(使用端自己的 `<FieldError>` 有字時只畫使用端那行),單獨用畫在計數那一行下面;純顯示與表格格不報(表格格的錯誤由表格顯示)。不用 `useFormValidation` 的表單自己比 `value.length > maxLength`。【AI 推導 2026-12-01;錯誤句與讀屏句的字 AI 擬】
- **數法**:值的 `.length`(UTF-16 碼元)—— 與原生 maxLength 擋字的數法同一種,計數與擋字永遠一致(一個表情符號可能算 2)。
- **開關預設關**:只設 `maxLength` 不會自動出現計數,要 `showCount`【AI 推導 2026-11-26:上面的 Carbon、Polaris 與 Ant(<https://ant.design/components/input>)也要另外打開;Material Web 設了上限就自動出現】。
- **讀屏**:輸入元素的 `aria-describedby` 依序接說明、計數(那一格的 id = FieldContext `countId`)、「超過上限」那一行(出現時;同時是 `aria-errormessage`)。看得見的「12 / 100」對讀屏隱藏,念整句「已輸入 12 字，上限 100 字」,超過上限時念「已輸入 120 字，超過上限 20 字」。字數變了、停下來 1 秒而且焦點還在這個輸入元素上,才以禮貌模式念一次;播報區(sr-only + `role="status"` + `aria-live="polite"`)一直掛著只換字,放在計數那一格**外面**(放裡面描述會連播報一起念兩次)。單獨用又沒給 `id` 時,開了計數的控件自動給輸入元素一個 id。【AI 推導 2026-11-26:停頓 1 秒取自 Carbon TextArea、只在聚焦時念同 Polaris,原始碼連結同上】
- **機制**:控件經 FieldContext `registerControlCount` / `registerControlError` 把字數與「超過上限」那一行交給 Field 畫;送出時的判斷靠輸入元素掛的 `data-over-limit`(值 = 那一句),`useFormValidation` 讀它。實作 `./field-count.tsx`(`useControlCharCount` / `useControlOverLimit`)。沒開計數的 Field,DOM 與畫面都不變。
- **閘**:`scripts/gates/browser/link-input-error-text-invariant.mjs` C 組(C1–C10 各量什麼看檔頭)。範例:`../Textarea/textarea.stories.tsx`「多行輸入與字數限制」(有說明 + 計數、沒有說明只有計數、「分享摘要」先貼再刪 = `allowOverLimit`)。

## 邊界案例(家族共用 pointer)

- **極長輸入溢出**:由各元件 spec own — Input 超寬走原生水平捲動(`input.spec.md`「邊界(內容超寬)」)、Textarea 內容超出時 native 內部捲動 / view 態隨內容增高(`textarea.spec.md`「極長文字」)。
- **常見誤解 — disabled 時 label 該隱藏?**:不隱藏 — label 保留但變灰(`FieldLabel` disabled 灰化、required 星號同步 `text-fg-disabled`,SSOT `Field/field.spec.md`);停用原因由外部 Tooltip / help text 承擔(見「disabled 的停用原因」)。

## 表單驗證原則

詳見 `Field/form-validation.spec.md`。

## 選值控件的狀態 API 共同理由(Dim 26)

**分開判斷誰保存選值、誰控制浮層。** 需要把值交給表單，並不表示表單也要接管開關。先分辨外層要持續指定狀態、只給初始值，還是只需要收到通知。收到變更通知本身不代表擁有狀態。NumberInput、LinkInput、InlineEdit、PeoplePicker 的值同樣由外層持有(沒有 `defaultValue`);前三個各自另外的理由寫在自己的規格。

| 情境 | 選值 `value` | 浮層 `open` |
|---|---|---|
| Combobox、PeoplePicker、DatePicker 單日、TimePicker | 外層持有，編輯時成對傳 `value` 與 `onChange` | 控件管理，`defaultOpen` 設初始值，`onOpenChange` 通知 |
| DatePicker.Range | 同上 | 只收 `defaultOpen`，兩端焦點與開關由控件協調 |
| Select | 可由外層持有，也可用 `defaultValue` 初始化 | 同第一列 |
| SelectMenu | 外層持有，回呼名為 `onValueChange` | 可傳 `open` 控制，也可只給 `defaultOpen`，兩種都能接 `onOpenChange` |

- **誰保存選值？** 只有外層持有時（controlled-only），表單或應用程式保存唯一的選取結果，控件只需管理搜尋、草稿等暫態，不用跟第二份選值雙向同步。這幾個控件的 `value` 與回呼在型別上都能省略，省略時仍然不提供 `defaultValue` 後備值。Select 的例外及兩種值同傳時的優先順序見 `../Select/select.spec.md`「Controlled / Uncontrolled dual-mode」。
- **`onOpenChange` 什麼時候通知？** 用滑鼠、鍵盤或打字打開都通知一次,收起也一次;沒有真的開關就不通知,例:關著按 Esc。產品靠它在打開時才去抓選項,少一種打開法,用鍵盤的人就看到「沒有選項」。對照:Ant 跟現在不同才通知(`@rc-component/picker` 1.18.0 [`useDelayState.mjs` 第 18 行](https://unpkg.com/@rc-component/picker@1.18.0/es/PickerInput/hooks/useDelayState.mjs))、MUI X 開著才理 Esc(`@mui/x-date-pickers` 9.20.0 [`PickerPopper.mjs` 第 251 行](https://unpkg.com/@mui/x-date-pickers@9.20.0/internals/components/PickerPopper/PickerPopper.mjs))。閘 `scripts/gates/browser/picker-open-invariant.mjs` told 各列。
- **換到另一筆、還在載入時,改的是哪一筆？**【AI 推導 2026-12-27】**畫面上那一筆**。產品用 `startTransition` 換到另一筆、新的還沒到時,畫面上照樣是原來那一筆,而且可以操作:改值、重設、離開欄位、拖寬、關閉浮層,都通知原來那一筆的回呼。元件留給事件用的值與回呼,換上畫面才記(`../../hooks/effects.ts`),不在重畫當下記(React:重畫當下不寫 ref,見 [useRef](https://react.dev/reference/react/useRef))。閘 `scripts/gates/browser/control-value-invariant.mjs`(`pending-*` 各列)。
- **重選目前這一項要不要通知？**【AI 推導 2026-12-28】**不通知**:值沒有變。清單、日曆照樣收起,焦點照樣還。單選都一樣:Select、PeoplePicker 單選（值的名字跟名單不同時，點名單那一列是換成名單那一筆，照送）、DatePicker、TimePicker、Rating、Pagination 的頁碼、Tabs 與 ChipGroup 的 ⌄;RadioGroup、SegmentedControl 本來就這樣。例外:**按鈕開的清單每次都通知**,值由使用端自己管,要不要比由它決定。選單裡的單選(DropdownMenuRadioGroup)選完就拆掉,再打開認不出是哪一組、剛送出過什麼,寧可多通知一次,不吃掉使用者最後選的那一下;直接用的 SelectMenu 是同一類。少了它,產品接在通知後面的事會白做一次,例:篩選面板重選同一個欄位,已經填的值被清空。同一個值看畫面上的樣子,不看是不是同一份:只選日期的比那一天,不顯示秒的比到分,區間比兩端 —— 產品存的時間、秒不會被洗掉。產品還沒把上一次的換上時不算「目前」,換回原來那一項照送;選完就拆掉的表格格子也一樣。多選不受影響;再點一次就取消的(單選的 ChipGroup、選填的 Rating)值有變,照送。Calendar 點已選的那天也照送:那是「前往那天」。對照:Radix 跟現在不同才通知(`@radix-ui/react-use-controllable-state` 1.3.4 `setValue`)。實作 `../../hooks/use-pick.ts`;閘 `scripts/gates/browser/no-change-no-notify-invariant.mjs` same-*
- **何時只要收到開關通知？** 只要初始展開（Storybook OpenSnapshot、visual-audit M15）就用 `defaultOpen`。DataTable 在進入編輯時掛載編輯器並直接展開，再用 `onOpenChange(false)` 退出編輯（`../DataTable/cell-registry.tsx`），不用自己重演鍵盤、取消與確認流程。搜尋或草稿如何重設，見各欄位的「Open-pair」段。
- **何時擴充狀態 API？** Radix Popover([radix-ui.com/primitives/docs/components/popover](https://www.radix-ui.com/primitives/docs/components/popover))/ Ant Select([ant.design/components/select](https://ant.design/components/select))/ MUI Select([mui.com/material-ui/api/select](https://mui.com/material-ui/api/select/))都提供受控 `open` 供外部協調。DS 欄位依實際需求決定是否開放控制權（Rule-of-3）。將上述任一單一模式擴為雙模式是重大 API 擴充。確有此需求時，沿用 `hooks/use-controllable.ts` 的 `useControllable`（Select 的值、SelectMenu 的開關已有先例），並驗證受控與非受控之間的切換。

## 禁止事項

- ❌ 不在 disabled input 內放 info icon——停用原因放外面,用哪一種見「disabled 的停用原因」
- ❌ 不在 input 尾部放 error 狀態 icon——邊框顏色已傳達 error
- ❌ endAction 不可傳入 ReactNode——使用 InlineActionConfig 宣告式 API
- ❌ endAction 的 inline action 不可省略 `aria-label`（即 `label` 欄位）
- ❌ 不可編輯 view / readonly 空值用全形 em dash `—` 或 `text-fg-muted`——半形 `-` + `text-foreground`(「-」是供檢視的值,同 readonly value 色;disabled → fg-disabled);可編輯 table cell view 空值為空白(見「null / undefined 值」分流表)
- ❌ Field 的 readonly 模式不可用於 DataTable cell——readonly 有底色和 wrapper 開銷，table cell 用 `mode="view"`

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/field-controls.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `agent-panel.spec.md`
- `circular-progress.spec.md`
- `combobox.spec.md`
- `data-table.spec.md`
- `date-picker.spec.md`
- `element-anatomy.spec.md`
- `field-control-group.spec.md`
- `field-interaction.spec.md`
- `field.spec.md`
- `form-validation.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `link-input.spec.md`
- `motion.spec.md`
- `number-input.spec.md`
- `pagination.spec.md`
- `people-picker.spec.md`
- `rating.spec.md`
- `segmented-control.spec.md`
- `select-menu.spec.md`
- `select.spec.md`
- `slider.spec.md`
- `textarea.spec.md`
- `time-picker.spec.md`
- `uiSize.spec.md`
