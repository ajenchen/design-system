---
component: FieldControls
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
  - isStructural
---

<!-- @size-budget-allow: 2026-12-09 dptype 加「點欄位開關浮層、清除 ×、打開時焦點去哪」(Field 家族五個浮層欄位的點擊 / 清除 / 開啟焦點規則唯一住所,14 份元件規格指回本段名)後手寫量 518 行,超過一般 spec 過渡上限 500。拆檔要連動 14 份規格的段名指標與閘的 @implements 錨點,另開待辦(dptype 共用檔草稿 BL-NEW-2)拆出後拿掉本行。 -->
# Field Controls 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限與當年「cap 800」的來歷 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> Family 4 (Field Control Layout) SSOT owner。Input / NumberInput / DatePicker / Select / Combobox / LinkInput / TimePicker / Textarea / PeoplePicker 等皆消費 `fieldWrapperStyles` / edit-readonly-disabled 三態 mode architecture / endAction 處理 / `mode="view"` 渲染 pattern / Inline Action canonical(後者也 cascade 到 Sidebar / TreeView / DropdownMenu)。scope 本質 > 單一元件。

> **注意**：此文件是 Field Controls（Input / NumberInput / DatePicker / Select / Combobox / LinkInput / PeoplePicker 等)**共用**的設計原則，與 `Field/field.spec.md`（表單 Layout 容器）**不是同一個東西**。
>
> - **Field Controls**（本文件）：具體的資料型別輸入元件，內部含 edit/readonly/disabled 三態 + 格式化 + DataTable Display 共用
> - **Field**（`Field/field.spec.md`）：shadcn 風格的表單 Layout 容器（label + description + error;shadcn [field.tsx#L237-L247](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L237-L247) 同樣拆 `FieldLabel` / `FieldDescription` / `FieldError`），wrap 上述 Field Controls 元件

**Layout Family**：依 `patterns/element-anatomy/element-anatomy.spec.md` 的 4-Family taxonomy,本 spec 是 **Family 4（Field Control Layout）的 SSOT**。結構 `fieldWrapperStyles + [startIcon?] [<editable content>] [endAction?]`，**視覺對齊 Family 1（Menu item layout）**——Select trigger 的高度 / 字體 / icon size / **水平內距** 必須跟其 SelectMenu options 連續一致。水平內距那一軸 2026-09-17 補進本清單:畫面上它一直成立(兩邊都是 12px content gutter),但在此之前沒有被寫進規則、也沒有共同的 token 主人 —— 現在 field 走 `--field-px`、row 走 `--item-px: var(--field-px)`(owner `patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」)。Consumers: Input（canonical）, NumberInput, DatePicker, Select, Combobox, LinkInput, PeoplePicker。

## 定位

Field Controls 是資料輸入與顯示的基礎元件。每種資料類型（text、number、date、select...）對應一個元件，同時服務 Form 和 DataTable：

- **Form**：用 Field Controls 的 edit / readonly / disabled 三態（在 Field 容器內）
- **DataTable**:以 Field Controls 的 `mode="view"` 渲染 cell

每個元件擁有該類型的格式化邏輯（唯一真實來源），Form 和 DataTable 消費同一份 code。

---

## 架構

```
components/
├── Field/
│   ├── field.tsx               ← Field 佈局容器(label + control + desc + error)
│   ├── field.spec.md           ← Field 佈局容器設計原則
│   ├── field-controls.spec.md  ← 本文件
│   ├── field-types.ts          ← FieldMode / FieldVariant 共用型別(InlineActionConfig 住 patterns/element-anatomy/item-anatomy.tsx;舊 getMenuListMinHeight 2026-09-08 退役)
│   └── field-wrapper.tsx       ← 共用 wrapper 樣式、bareInputStyles、EMPTY_DISPLAY
├── Input/                      ← Input(含 mode="view";與 Field 平行的兄弟目錄,以下同)
├── NumberInput/                ← NumberInput(含 mode="view" + formatNumber)
├── DatePicker/                 ← DatePicker(含 mode="view" + formatDate)
├── Select/                     ← Select(含 mode="view")
├── Combobox/                   ← Combobox(含 mode="view")
├── LinkInput/                  ← LinkInput(含 mode="view")
├── PeoplePicker/               ← PeoplePicker + PersonDisplay(cross-component primitive)
└── Textarea/                   ← Textarea(多行)
```

每個元件統一以 `mode` prop 切換樣態：
1. **edit / readonly / disabled** — Form 用，可編輯 / 鎖定 / 不可用
2. **`mode="view"`** — 純格式化顯示（取代過往的 `XxxDisplay` 子元件），用在三處:DataTable cell、InlineEdit 的靜止態(委派路徑)、Field 層純顯示 `<Field mode="view">`(唯一用途 = 整組按「編輯」才變表單的區塊平常的樣子,`./field.spec.md`「閱讀情境」的「不變與邊界」)。不在原地變成表單的唯讀資訊區塊不用它,用 `DescriptionList`(`./field.spec.md`「何時不用」)

---

## Field 框架地圖(兩軸 + InlineEdit 疊上層)— SSOT(2026-07-09 user 拍板收斂)

Field 家族 = **一個 `fieldWrapperStyles` cva + 兩條正交軸**;`InlineEdit` 是**疊在其上的組合 primitive**,不屬於任一軸。此段為「框架為何長這樣」的單一住所。

**軸一 `mode`(4)× 軸二 `variant`(2)**(2026-07-16 round16 `display`→`view` 更名 + Model A):`variant` 只有 `default`(公開,完整 chrome)與 `naked`(`@internal`,cell-as-input:edit×naked 自畫 border-based state machine,view×naked 只留上下透明框(DataTable 行高契約 `--table-cell-py` 減掉的那一份,`../DataTable/data-table.spec.md`「四、行高模式」)、左右不畫,由 host cell 供視覺邊框與左右內距;**兩態的字都在格子左右緣往內 `--table-cell-px` = 表頭字**(2026-11-25):靜止 = TD 內距 `--table-cell-px` + 0,編輯中框畫在格子邊上 = 框寬 + 左右內距 `--table-cell-px` − `--field-border-width`(修前兩態都是 13、表頭 12,日期 / 選單 / 人員欄靜止 12、一進編輯跳 13;12 的出處 `../../tokens/uiSize/uiSize.spec.md`「與 `--table-cell-px` 的關係」;閘 `scripts/reading-context-invariant.mjs` G7);只 DataTable `cell-registry.tsx` 消費;所有框寬都讀 `--field-border-width`,`../../tokens/uiSize/uiSize.spec.md`「Field 外框寬與框內字線」)。`bare`(透明外殼)**2026-07-09 退役**;SSOT `field-types.ts` `FieldVariant`。有效組合:default × {edit/view/readonly/disabled};naked × {edit/view}。**`readonly×naked` / `disabled×naked` 死格 2026-07-16 移除**——DataTable cell「disabled」態廢除 + readonly 從不入 naked,全庫 0 消費;軸對稱靠 cva 省略天然覆蓋。readonly 的焦點指示:鍵盤聚焦時邊框轉主色 1px、滑鼠點不變(2026-11-11;規則見下方「Focus 行為」readonly 段)。**型別層 public/internal union(2026-07-14 API 策展 E)**:公開 `FieldVariant = 'default'`;`naked` 收 `FieldVariantInternal`(`@internal`),cell-registry 經 `WithFieldVariantInternal` 消費。

**軸一 `view` mode(2026-07-16 Model A;左側 2026-10-21 照 user C1 甲改)**:`view`(原 `display`)= 非表單的值呈現,用在哪三處照本檔開頭「每個元件統一以 `mode` prop 切換樣態」第 2 點(cell / InlineEdit 靜止態 / Field 層純顯示;唯讀的詳情區塊用 `DescriptionList`,user 2026-11-25 FIELD-VIEW 點選「甲：欄位純顯示 (Recommended)」定了 Field 層純顯示的唯一用途)。**`view×default` = edit 幾何減 chrome 與左內距**——保留 `py` + `h-field`、上下透明邊(`--field-border-width`)與右側(右內距、帶箭頭時的箭頭位置),拔 border/bg(透明),**左內距與左邊框歸 0** → 值的第一個可見元素齊控件左緣 = 標籤左緣(user 2026-10-21 在確認頁 C1 留言:視覺上全部對齊標籤是肯定且必須的〔UD-U1021-13〕;左側回到 2026-05-13 Path Ⅰ 的齊標籤,上下與右側維持 Model A)。InlineEdit 的 read↔edit 零跳由它自己外包的 `fieldViewGeometry` 補位(下方「InlineEdit ≠ mode ≠ variant」),不靠 view×default 的左內距。**`view×naked` = bare**(host TD 給 padding),與 view×default **不同用途、不 collapse**。世界級對照 Bootstrap [`.form-control-plaintext`](https://github.com/twbs/bootstrap/blob/main/scss/forms/_form-control.scss)(上下保留、左右 0)+ Salesforce [`.slds-form-element__static`](https://github.com/salesforce-ux/design-system/blob/master/ui/components/form-element/base/_index.scss)(無左右內距)。geometry 抽 `fieldViewGeometry(size, multiline)` helper(InlineEdit view 態幾何 SSOT)。

**軸二 就地編輯 host(InlineEdit ＝ DataTable cell,同一份語義,2026-07-16)**:只有 **`view ↔ edit` 二態 + `editable` 判準閘**(布林/callback,預設 true),**無 disabled 態**——世界級就地編輯 detail-pane / grid 皆無 disabled cell:[MUI X isCellEditable](https://mui.com/x/react-data-grid/editing/) / [AG Grid editable](https://www.ag-grid.com/react-data-grid/cell-editing/)。`editable=false` → view 無 hover 入口、無藍框、**不灰化**。永久唯讀值見 InlineEdit「editable 閘」,不用 disabled。

**InlineEdit ≠ mode ≠ variant**:它是 **view↔edit 二態切換**——靜止 = 純值/格式化(內容 + 隱形 Pressable),點擊/Enter 才生一個 **edit-mode Field 控件**(預設 `<Input mode="edit">`,可 `renderEdit` 換 Textarea/Select)。站在 mode 軸**之上**。**Model A:InlineEdit 不自帶 geometry cva**——**兩條 view 路徑都用 `fieldViewGeometry`(field-px)**(2026-07-17 對齊 root cause 修):(a) 值-格式化路徑用 `fieldViewGeometry` **包住** `<Control mode="view">`(委派控件 bare view 皆 0px → 包住統一 field-px + 內部格式化間距仍由控件提供);(b) 純值/標題 `<Tag>` 直接套 `fieldViewGeometry`。本體只給:**依標籤位置的對齊盒(標籤在上含獨立使用:框左右外伸 `--field-bleed`,字貼標籤 / 標籤在左:不外伸,框 = 一般輸入框的位置,字在框內字線;不依 fieldCtx)**+ exit 保證(pointerdown-outside)+ hover bg + focus 藍框 + 隱形 Pressable。edit 態完全繼承原 field(進入編輯就是那顆原本的欄位控件,不另做一套編輯外觀)。同組欄位的對齊、標籤色與列高(閱讀情境)住 `./field.spec.md`「閱讀情境」,本段不重述。

**`naked` vs `InlineEdit`(不同層級,非冗餘)**:`naked` = 視覺外殼變體(chrome 層),靜止態**仍是控件**(裸 input),對應 in-cell 即時編輯;`InlineEdit` = 互動組合(behavior 層),靜止態**不是控件**(純值),對應 click-to-edit。各自獨立。

**InlineEdit 多行 / padding / 零位移契約(Model A)**:read↔edit 零跳 = view 與 edit **同一顆控件、只差 chrome**。**多行(`multiline`)**:edit 自動用 `<Textarea mode="edit">`,view 用 `fieldViewGeometry(size, true)` = `items-start py-[var(--field-control-py-{size})]`(**= Textarea edit 同尺寸的上下內距**,同一個 `--field-control-py-*` token,`../../tokens/uiSize/uiSize.spec.md`「Field Control Vertical Padding」;2026-12-10 BL-381 M-22 更正舊寫法 `py-2`)。**多 tag / avatar / prefix 換行的 wrap py 由委派控件 view mode 提供**(= 它 edit 的 py)—— 故 view×default **不可** collapse 成 `!py-0`。左右(指軸向,不是標籤在左的「水平排」):標籤在上時 InlineEdit 外伸 `--field-bleed`(框寬 + `--field-px`)拉整塊到欄左緣、view(`fieldViewGeometry` 統一 `px-[--field-px]`,含委派控件 bare view 被包住)連同框寬被抵消 → 值/tag 落標籤左緣;標籤在左時不外伸(`../InlineEdit/inline-edit.spec.md`「對齊盒」)。edit 態繼承原 field(不統一 px)→ 純文字零跳、Tag 左移 9px(只來自 edit 的 tagPadding,接受)。像素量測:`scripts/reading-context-invariant.mjs`(CI)。

---

## Mode — 表單三態 (view 見下方 View 段)

下表涵蓋 Form-context 三態(edit / readonly / disabled);完整 `FieldMode` 為四值(`'edit' | 'view' | 'readonly' | 'disabled'`,2026-07-16 `display`→`view` 更名),`view`(非表單值呈現)於下方 `## View` 段記載。

| Mode | 底色 | 邊框 | 文字色 | 用途 |
|------|------|------|--------|------|
| `edit` | surface | border（hover 深一階、focus primary） | foreground | 表單可編輯欄位 |
| `readonly` | neutral-2(`--bg-readonly`)| 無 | foreground | 表單中不可編輯但可見的欄位;有就地編輯的區塊裡也可用(想明確表示不能改時;代價見 `../InlineEdit/inline-edit.spec.md`「editable 閘」,user 2026-12-08) |
| `disabled` | neutral-2(`--bg-disabled`)| 無 | fg-disabled | 表單中被停用的欄位;有就地編輯的區塊裡不用(不能改的值一律 `editable={false}`,同上) |

三種模式共用同一個 wrapper 結構（`fieldWrapperStyles`），只有底色、邊框、文字色不同。

**Boolean / 單選控件的 readonly(2026-06-12 user 拍板)**:Field 內 readonly 的 Checkbox / Switch = 同一 `fieldWrapperStyles` readonly 灰框 + 勾 / 叉圖示(true = Check、false = X,中性前景色;view 同款值語言,圖示 SSOT = `../SelectionControl/boolean-value.tsx` 的 `BooleanValueIcon`;2026-07-09 起由 ✓/— 字形改成圖示);RadioGroup = 灰框 + 選中項 label(= Select readonly 同款呈現)。理由:同一張 readonly 表單中,文字控件有灰框鎖定訊號、boolean 保留全彩控件會誤導「仍可操作」。standalone readOnly(settings list / SelectionItem row)維持原樣鎖互動。**邊界**:Rating readonly = 精簡版「★ 4.7 (12,843)」(一顆實心星 + 數值 + 選填評論數,`role="img"`;不畫 max 顆星、不包灰框 —— 2026-09-26 user 拍板「唯讀直接一律給精簡版」,規則與世界級對照見 `../Rating/rating.spec.md`「整顆與精簡版」規則 2);Slider 在 `<Field mode="readonly">` 內 = 鎖互動保留正常視覺(value 可讀不降色,pointer-events-none + thumb tabIndex=-1)。

### Loading state(這個值在讀取 / 驗證 / 儲存)

Loading **不是第四個 mode**,是 `edit` mode 的子狀態,語義 = **editable 仍可輸入**(UX「邊改邊讀」:async validation / 值寫回中 user 常需要繼續修正,凍結輸入反而破壞心流)。

**`loading` 的語意收窄為「這個值」在處理(2026-09-09 user 拍板)**:讀取現值 / 驗證 / 儲存中 —— 全家族一個字一個意思。**不是**「建議清單 / 選項在抓」:那是 Select / Combobox / PeoplePicker 的 `optionsLoading`(指示只在選單內,`../SelectMenu/select-menu.spec.md`「Loading」),Input 沒有選項清單所以沒有這個 prop。2026-09-08 之前兩件事共用一個字、一個槽,結果是同一時刻兩顆轉圈。

**世界級流派選擇**(editable 派 vs readonly 派):

| DS | Loading input 做法 | 流派 |
|----|-------------------|------|
| Ant Input.Search | **input 仍 editable**,搜尋鈕轉圈;Enter 送出另鎖([Search.tsx#L167-L172](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L167-L172)、[#L229](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L229)) | editable |

**本 DS 採 editable 派**(同 Ant Input.Search,出處見上表)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/Search.tsx#L167-L172)):
- **UX 理由**:debounce 搜尋場景,user 邊打邊看建議,凍結一格會卡節奏;async validation 若第一次失敗,user 該能立即改,不是等 spinner 完才能動
- **對照 readonly 派**:readonly 派適合「提交後驗證」的場景(e.g. 表單 submit → 驗證),本 DS 的 `loading` prop 用在 inline validation / 值寫回中,editable 更 fit

**實作 canonical(Input / Combobox 等具 async 語意的 Field 元件;NumberInput 不提供 loading——見 `number-input.spec.md`「Loading」)**:
- API:`loading?: boolean` prop
- 內部:`loading=true` → wrapper `aria-busy="true"` + **endAction slot 自動塞 `<CircularProgress size={iconSize}/>`**(與 `endAction` prop 互斥,loading 優先)
- input **不進 readonly / disabled**,保持可編輯
- Select / Combobox / PeoplePicker(trigger 不是 input):同一個 `loading` = 值處理中,轉圈放 ChevronDown 左邊的 suffix 位置(`select.tsx` / `combobox.tsx` `chevronEl`)+ 觸發點 `aria-busy`,與選單開關、選項多寡無關;**選項載入是另一個字 `optionsLoading`**,指示只在選單內的載入訊息列,觸發點與浮層搜尋列都不轉圈(2026-09-09,SSOT `../SelectMenu/select-menu.spec.md`「Loading」)
- CircularProgress 尺寸:程式化 `iconSize`(sm/md=16, lg=20),消費者不用再傳
- CircularProgress 顏色:走預設 `text-primary`(表達「正在處理,請注意」)
- startIcon(Search 等語義 icon)**不受 loading 影響**,保留原位置

```tsx
// 世界級 canonical:欄位值正在驗證(如帳號是否已被使用),user 仍可修改
<Input startIcon={AtSign} loading placeholder="使用者名稱" />
// → 語義 icon 在 prefix(保留身分)
// → CircularProgress 在 endAction 位置(暫時狀態:這個值在處理)
// → input editable + aria-busy,user 可繼續輸入 / 修改
```

❌ 禁止手刻路線:
```tsx
// 絕對不寫
<div className="relative">
  <Input startIcon={Search} />
  <div className="absolute right-3 top-1/2 -translate-y-1/2">
    <CircularProgress size={16} />
  </div>
</div>
```
手刻 absolute 對齊容易跑掉(Field 元件內 loading 指示與既有 endAction 垂直對齊不一致)。一律用 `loading` prop。

### disabled 的停用原因

停用原因由外部承擔，不在 input 內放 info icon：
- **Tooltip**：包住整個 Field 元件（wrapper `<div>` 不是 disabled 元素，可正常接收 hover）
- **Form help text**：在 input 下方說明（Form 層負責）

### 原生屬性與 mode

未顯式傳 `mode` 時,`disabled` / `readOnly` 原生屬性參與 mode 解析(disabled → `'disabled'`,優先於 fieldCtx.mode;readOnly → `'readonly'`,只輸給 Field 的 `view` / `readonly` / `disabled`);**顯式 `mode` prop 永遠最優先**,不被原生屬性覆蓋。完整 precedence 見「Field context cascade — SSOT」表。

**在 `<Field>` 裡寫原生 `readOnly` 有效**(2026-12-10 BL-364;此前 Field 沒寫 `mode` 時 context 一律是 `'edit'`,排在 readOnly 前面,`<Field><Input readOnly /></Field>` 畫成可編輯、可打字):Field 的 `edit`(預設或明寫)只表示「這一欄可以編輯」,控件自己的 `readOnly` 是更窄的限制,照它 —— 例:整組按「編輯」變成表單(`<Field mode={editing ? 'edit' : 'view'}>`)時,編號那一欄寫 `readOnly`,編輯中仍是唯讀;Field 的 `view` / `readonly` / `disabled` 是整欄 / 整組的狀態,照舊蓋過控件的 `readOnly`。世界級同向:控件自己的 readOnly 在表單欄位包裝元件裡照樣生效 —— MUI InputBase 的 FormControl 狀態清單不含 readOnly、readOnly 直接給 input([InputBase.js#L329](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/InputBase/InputBase.js#L329)、[#L588](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/InputBase/InputBase.js#L588));Chakra `isReadOnly: readOnly ?? isReadOnly ?? field?.isReadOnly`,控件的先於 FormControl 的([use-form-control.ts#L81](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/form-control/use-form-control.ts#L81));Ark UI `mergeProps(field?.getInputProps(), props)`,控件自己的 props 蓋過 `Field.Root` 給的([field-input.tsx#L13](https://github.com/chakra-ui/ark/blob/e09ce9dc7c27b6d14258eca4119f546f2b69b680/packages/react/src/components/field/field-input.tsx#L13))。【AI 推導 2026-12-10:Field 明寫 `mode="edit"` 也讓 readOnly 生效(不只預設),依據同上三家「控件自己的先」與上例;待辦 BL-364 列的選項 (a)「Field 只在顯式寫 mode 時才往下傳」在上例會讓編號欄編輯中變可打字,沒採】判定表:`scripts/check-field-cascade-resolve.mjs` Check 3。

---

## Error — 正交於 mode

Error 是 boolean prop，獨立於 mode。只在 `edit` 模式下有視覺效果（`border-error`）。

- Error 視覺在 Field（input）層級：紅色邊框 + `aria-invalid`
- Error 訊息在 Form 層級：help text 顯示在 input 下方
- Field 不在尾部放狀態 icon（如 ⚠️）——邊框顏色已經傳達了 error 狀態

Field wrapper 透過 context 注入的 key 是 `invalid`(**非 `error`**;`field.tsx` 的 `FieldProps.invalid` 經 `Field` 寫進 context);各控件以 `useResolvedFieldInvalid` 合併自身 `error` prop 與 context `invalid`,消費者不需在每個控件手動傳。（`error` 另為 `fieldWrapperStyles` 內部 cva 軸名 + 各控件公開 boolean prop;Field 容器層 / context 一律用 `invalid`。）

---

## Field context cascade — SSOT（2026-06-08）

`<Field>` 透過 context 把欄位狀態流給「所有」子控件，控件**不可各自手刻解析邏輯**，一律消費 `field-context.ts` 的 resolver hook（SSOT，precedence 全庫一致）：

| 流下的狀態 | Resolver hook | Precedence |
|---|---|---|
| size | `useResolvedFieldSize(prop, fallback?)` | prop > Field 明確指定的 size(寫了 `size`,或 Field 解析出控件偏好尺寸)> 控件傳的 fallback > Field 預設 md > 表格 surface size(沒有 Field 時)> `'md'`(傳了 fallback 就不接表格尺寸:Switch / Checkbox / SegmentedControl / Slider 傳 `'md'`) |
| disabled | `useResolvedFieldDisabled(prop)` | prop > fieldCtx.disabled > false |
| mode | `useResolvedFieldMode({ mode, disabled, readOnly })` | 顯式 mode prop > 有效 disabled→`'disabled'` > fieldCtx.mode 是 view / readonly / disabled > readOnly > `'edit'`(Field 的 `edit` 不蓋控件的 readOnly,見「原生屬性與 mode」) |
| variant | `useResolvedFieldVariant(prop)` | prop > fieldCtx.variant > `'default'` |
| error/invalid | `useResolvedFieldInvalid(prop)` | prop OR fieldCtx.invalid |

**precedence 關鍵**：顯式 prop 永遠最優先（故 DataTable cell 顯式傳 mode/size → 完全不受 context 影響）；其次「有效 disabled」（prop 或 `<Field disabled>`）強制 `'disabled'` 完整 chrome（對齊 MUI FormControl:[FormControl.js#L293](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/FormControl/FormControl.js#L293)「If `true`, the label, input and helper text should be displayed in a disabled state.」）。`<Field disabled>` 只設 `ctx.disabled=true`、`ctx.mode` 仍是 `'edit'`，故控件**必須讀 disabled 而非只讀 mode**，否則 `<Field disabled>` 失效（2026-06-08 PeoplePicker/Switch/Rating/Slider/Avatar 之 cascade bug 根因）。

### 哪些元件吃 `<Field disabled>` cascade（一致判斷標準）

判準 = **「這個元件是不是承載／編輯一個欄位值的互動控件？」**（對齊 MUI FormControl 對 form control 的 cascade([FormControl.js#L293](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/FormControl/FormControl.js#L293))、Ant `Form disabled` 排除非表單控件如 Segmented/Tabs([form/index.en-US.md#L73](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/form/index.en-US.md#L73);segmented / tabs 的 index.tsx 不讀 `DisabledContext`)）：

- **承載欄位值的互動控件** → 完整 cascade（disabled + 有 view 態者含 mode）：Input / NumberInput / Textarea / LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker / Switch / Checkbox / RadioGroup / Slider / SegmentedControl / Rating。
- **欄位內的展示元素**（Avatar）→ 跟隨 `<Field disabled>` / `<Field mode="disabled">` **變淡**（視覺一致），用 fieldCtx 存在性 scope（DataTable cell 無 fieldCtx → 不影響）。
- **獨立 action 元件**（Button）→ **不**自動 cascade；由 consumer 自控 `disabled`（對齊 MUI Button 無 FormControl 整合([Button.js](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Button/Button.js) 全檔不讀 FormControl)+ Ant 排除 custom／非表單控件([form/index.en-US.md#L73](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/form/index.en-US.md#L73)「only available for antd components」)）。

注：有 view 渲染分支者（Input 家族 / Select / Combobox / DatePicker / TimePicker / PeoplePicker / **Checkbox** / **Switch**，後二者 view = 勾 / 叉圖示 `BooleanValueIcon`）完整響應 `<Field mode="view"/"readonly">` + `<Field disabled>`；**Slider / Rating 無 view 態但有 readonly cascade**（2026-06-12 補:Slider readonly = 鎖互動保留視覺;Rating readonly = 唯讀精簡版「★ 數值」role=img(2026-09-26 起)）+ 響應 `<Field disabled>`;**SegmentedControl 無 view/readonly 態**（僅 enabled/disabled）→ 只響應 `<Field disabled>`。**group 控件（Checkbox/RadioGroup/Switch/SegmentedControl）雖非 fieldWrapperStyles 消費者，仍一律經 resolver hook 解析**（gate Check 1b/2 強制）。

**機械強制**：`scripts/check-field-cascade-resolve.mjs`（required CI:`ci.yml` verify-static 直呼主判定,再跑配對測試 `scripts/test-check-field-cascade-resolve.mjs` 證明它會紅）—— 消費 `fieldWrapperStyles` 的控件若散落手刻 `fieldCtx?.{disabled,mode}` 解析（而非走 resolver hook）= fail，防新控件重演 cascade 漏接。

---

## Size — 與 Button 對齊

| Size | 高度 token | Tailwind | 字體 |
|------|-----------|----------|------|
| `sm` | `--field-height-sm` | `h-field-sm` | text-body |
| `md` | `--field-height-md` | `h-field-md` | text-body |
| `lg` | `--field-height-lg` | `h-field-lg` | text-body-lg |

高度使用 `--field-height-*` semantic token（rem 單位），與 Button 共用同一組 token，同 size 的 Field 和 Button 並排時高度一致。

---

## 寬度軸(width: fill / hug)— 正交軸(2026-07-08 user 拍板;2026-11-15 加數字 = 固定寬)

Field 家族 wrapper 的寬度軸,與 mode / variant / size / error 全部正交:

| width | 行為 | 何時用 |
|-------|------|--------|
| `fill`(default)| `w-full` 填滿容器 — 原行為,零回歸 | form 表單直欄(欄位左緣對齊)、DataTable cell |
| `hug` | `w-fit max-w-full` 依內容收縮 | detail pane inline metadata(狀態/優先級/負責人 點擊即編輯)、toolbar 內 field |
| 數字(px)| 固定寬:行內 `width: Npx` + `max-w-full`(cva `fixed`,窄容器裡仍不超出容器) | 工具列 / 篩選列 / 併排欄位組(FieldControlGroup)裡「要固定寬」的那一格,例如國碼下拉 88、篩選欄位 160 |

**定義(user verbatim)**:hug 寬 = value 寬 + 其中各元素寬 + 彼此間距 + field 內部 padding —— **框線、互動、樣式全部不變,只有寬度變**(就是一般 field 把寬度改 hug)。`max-w-full` 保證窄容器不溢出(`min-w-0` + truncate 照常)。

**數字 = 固定寬**(2026-11-15;user 2026-11-11 回覆「尺寸:甲」,甲 = 決策頁選項原文,AI 擬、user 選:「輸入框、下拉需要固定寬時也用 width 填數字。」):2026-11-15 前欄位要固定寬沒有任何有型別的管道,
DS 自己的範例只好寫 `className="!w-[140px]"` 或 `w-48` 這類寬度類別(不帶 `!` 也蓋得過 `w-full`,`cn()` 經 twMerge 由後寫者勝;2026-12-10 BL-381 M-25 更正舊句「帶 `!` 才蓋得過」),產品照抄還會被 consumer 檢查擋。數字一律是 px(與 DataTable 欄寬 `meta.width`、AgentPanel `width` 同一種單位);
consumer 明寫的 `style.width` 仍勝過它。全 DS 尺寸參數的命名規則住 `ds-canonical/references/props-naming.md`「尺寸參數」。

- 鋪線範圍:`fieldWrapperStyles` cva 軸(SSOT,`fill` / `hug` / `fixed`)+ `fieldWidthVariant` / `fieldWidthStyle`(`field-wrapper.tsx`,所有收 `FieldWidth` 的控件一律經這兩支)
  + Select / Combobox / DatePicker / DatePicker.Range / PeoplePicker / TimePicker 轉發 `width?: FieldWidth`(型別 `Field/field-types.ts`);
  Input 收 `FieldWidth`(`hug` = field-sizing 做法;2026-11-15 前叫 `autoWidth`,已移除);NumberInput / LinkInput 收 `'fill' | 數字`
  (依內容寬會隨輸入跳動、目前沒有情境,不開【AI 推導 2026-11-15;TimePicker 補 `width` 同為 AI 判斷,user 原話沒有點名這三個元件】)。Input / NumberInput / LinkInput 的 HTML 原生 `width` / `height` 已從型別拿掉 ——
  `<input type="text">` 的這兩個屬性沒有作用,留著 = 寫了不報錯也不生效(audit-r7 INV-02)。Textarea 不在這條軸上(多行輸入一律撐滿)。
- **何時不用**:form 直欄(fill 對齊)、DataTable cell(naked 已 `!h-full` 滿格,cell 寬由 column 管)
- **欄位內搜尋讓位不改欄寬**(2026-10-07,待辦總帳 K4):可搜尋欄位打開時,值裡用文字畫的部分(只選「不限」、PeoplePicker 多人只選 1 位的名字)讓位給欄位內搜尋框,
  它原本的寬留在搜尋框那一格 —— hug 欄位打開前後、打的字沒超過那段值之前欄寬不變(規則 `../SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」、
  `../PeoplePicker/people-picker.spec.md` §C;probe `field.stories.tsx`「欄位內搜尋讓位 × 欄寬驗證」(probe 元件在 `_field-contract-probes.tsx`),閘 `scripts/searchable-field-keys-invariant.mjs`)。
  **單選同一條**(2026-10-13,待辦 K7):Select(含 PeoplePicker 單人)依內容寬時,打開後搜尋框那一格 = 兩把看不見的量尺取大 ——
  關著時那一段值的樣子(值的圖示 / consumer renderer,例如頭像 + 名字 / Tag / 提示字)與打的字 + 插入點;輸入框填滿那一格、自己不帶寬。
  打開前後欄寬不變,打的字比值寬才跟著長(`../Select/select.tsx` `CustomSelectTriggerContent`)。
  **多選文字標籤不再縮成只剩「+N」**(2026-10-13,待辦 K6):標籤可見數改量「全部攤開」那一刻的寬(Tag 全顯示、「+N」轉成看不見的量尺),
  不受上一次決定影響,也與 Tag 寬同一種小數單位 —— 三顆放得下就三顆都在,容器(`max-w-full`)真的放不下才收進「+N」;
  **父層再變寬就放回去**:欄位外框的父層也被觀察(依內容寬時只有它會在空間回來時變),與 PeoplePicker 頭像串看的是同一層
  (規則 `../Combobox/combobox.spec.md`「單行溢出」,與 PeoplePicker 頭像串 2026-09-07 拆的棘輪同一類,`../PeoplePicker/people-picker.stories.tsx`「寬度貼合內容 × 多人」;
  閘 `scripts/tag-overflow-room-invariant.mjs`(含父層 192 → 400 → 120 → 400px 那一段),probe 同上)
- Benchmark(M22):shadcn v4 SelectTrigger 預設 `w-fit`(https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L39)/ Radix Select Trigger intrinsic sizing(https://www.radix-ui.com/primitives/docs/components/select)

---

## Focus 行為

`<input>` / `<textarea>` 在滑鼠點擊和鍵盤 Tab 時都觸發 `:focus-visible`(瀏覽器的啟發式:文字輸入一律判成立 —— Selectors 4 明寫這是 non-normative 的建議,https://drafts.csswg.org/selectors-4/#the-focus-visible-pseudo;Chromium / Firefox 連唯讀文字框也算),單靠 CSS 無法區分。

**可編輯文字輸入(edit / naked mode 的 input / textarea)**:統一 `border-primary`（1px），不加 ring、不加粗;滑鼠點與鍵盤都亮。

**readonly(可聚焦但不可編輯的 input / textarea / 唯讀三兄弟 / 唯讀觸發器 / NumberInput 唯讀值框)**:**長相**與可編輯態同一種 —— 欄位邊框轉主色 1px(靜止外框是 `border border-transparent`,1px 透明邊框、盒子在只是看不見,轉主色不會有位移);**只在鍵盤聚焦時畫,滑鼠點不變**(2026-11-11 user 逐字:「確認 polaris真的就是這樣的話那就照你建議」;Shopify Polaris 現行 `s-text-field` 唯讀滑鼠點 0 變化、Tab 才出藍環,https://shopify.dev/docs/api/app-home/latest/web-components/forms/text-field 「Store URL」範例,它的 CSS 有唯讀專屬的 `.input-wrapper.read-only:has(input:focus, textarea:focus) { box-shadow: none; }`)。完整規則與來源 owner = `ds-canonical/references/focus-canonical.md` 規則二「唯讀的 Field 控件」列,本段只記落地:
- **滑鼠點 = 不變**:點欄位、點它的標籤、點過再只按 Shift、Tab 進來後再用滑鼠點一下,外框都維持透明。點過之後真的按了鍵(方向鍵等)→ 照鍵盤畫(與按鈕「滑鼠點不畫、之後按鍵就畫」同一條,`focus-canonical.md`「什麼時候畫(真焦點)」)【AI 推導:user 定的是「滑鼠點不變、Tab 才出」,點過再按鍵算哪一邊沒有原話,依全 DS 同一條判準】。
- **鍵盤進來 = 恰好一個指示器**:焦點在欄位自己(唯讀觸發器 / 三兄弟 / NumberInput 值框)或裡面的唯讀文字框(Input)→ 欄位邊框轉主色;焦點在欄位裡**自己會畫框的東西**(LinkInput 的連結、PeoplePicker 的頭像)→ 它自己的全域 2px 外描邊,欄位邊框**不亮**。
- **機制**:`field-wrapper.tsx` readonly compound —— wrapper `focus-visible:not-data-pointer-focus:!border-primary` + `has-[:is(input,textarea):focus-visible:not([data-pointer-focus])]:!border-primary` + `focus-visible:outline-none`(@focus-suppress C,全域外描邊由邊框承擔);control(`<textarea>`)`focus-visible:not-data-pointer-focus:!border-primary`。div 型宿主滑鼠點時瀏覽器自己就判 `:focus-visible` 不成立;唯讀文字框瀏覽器會判成立,由 `lib/pointer-focus-guard.ts` `installReadonlyPointerFocusGuard` 在「焦點是指標給的」時掛 `data-pointer-focus`(document 層一支,所有唯讀欄位共用、元件端零接線;認唯讀靠最近的控件宿主 `data-field-mode="readonly"`)。
- **不在此列**:DataTable 試算表模式的格游標(滑鼠點唯讀格照樣移游標,`../DataTable/data-table.spec.md`「試算表模式(`spreadsheetMode`):點格、焦點框、區間色」);`mode="view"` 純顯示與 InlineEdit `editable=false` 本來就不可聚焦。
- **WCAG**:2.4.7 只要求**鍵盤**焦點可見 ——「Any keyboard operable user interface has a mode of operation where the keyboard focus indicator is visible.」;Understanding 對滑鼠:「While not normatively required, authors may consider still providing an explicit focus indicator for these cases.」(https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)。鍵盤 Tab 時的 1px 主色邊框保留,所以合規。
- **閘**:`scripts/readonly-focus-pointer-invariant.mjs`(16 個唯讀欄位 × 滑鼠點 / 點標籤 / 點過按 Shift / Tab 後再點 / Tab / 點過按鍵,+ 同頁可編輯欄位滑鼠點仍亮;對照組:還原舊 CSS、拿掉 guard)。

> **訂正歷程**:(1) 2026-09-10:原文寫的 ring idiom(`[&:has(:focus-visible)]:ring-2 ring-ring ring-offset-1`)已於 0cad81e8 隨 `ring-*` 家族退役(`focus-geometry-invariant.mjs` R1/R2 禁),當時**沒有補替代品** → readonly Input / Textarea 一度完全沒有焦點指示(實測:outline none、邊框 transparent、滑鼠點擊零視覺變化)。(2) 同日上午先補成全域外描邊,user 指出「為何不是模擬 field control focus 的樣式？field control focus應該是 1px的 border？對吧？」—— 長相改成邊框轉色;觸發條件順帶寫成 `focus-within`(滑鼠鍵盤都亮)並在本段寫「勿宣稱僅鍵盤」—— 那是 **AI 推導,不是 user 原話**(user 那句問的是長相)。理由當時寫「唯讀欄位一樣要能 Tab 聚焦(選取、複製值),焦點指示若跟可編輯態長得不同,使用者會以為那是另一種狀態」—— 長相這一半仍成立。(3) 2026-11-11:user 問「field readonly 之類的元件其被滑鼠點擊時，我們的ds是會出現藍色框的嗎？ 根據世界級的設計在滑鼠點擊時是否可以不用有任何樣式變化？」,看過四家設計系統的實機對照(來源見 `ds-canonical/references/focus-canonical.md` 規則二「唯讀的 Field 控件」列)後回「確認 polaris真的就是這樣的話那就照你建議」→ 觸發條件改為只認鍵盤(本段)。同時訂正本段開頭原寫的「瀏覽器規範」(實為非規範性建議)與「滑鼠也亮是因為文字輸入框的啟發式」(div 型宿主滑鼠也亮其實是 `focus-within`,不是瀏覽器)。

---

## 點擊與游標原則

### 點擊穿透

Field 內部所有不會觸發獨立 action 的元素必須 `pointer-events-none`，讓點擊穿透到底層的 input/select，確保使用者點擊 Field 內任何位置都能 focus/activate。

穿透（`pointer-events-none`）：startIcon、ChevronDown 下拉箭頭、tag 文字區域。
不穿透：endAction（clear、toggle password）、tag dismiss button——這些有自己的 action。

### 游標指引

可點擊的元素必須有明確的 cursor 變化：
- endAction、dismiss button → `cursor-pointer`
- input / select → `cursor-text` / `cursor-pointer`（原生行為）
- disabled → `cursor-not-allowed`

### 點欄位開關浮層、清除 ×、打開時焦點去哪(2026-12-09;本段是唯一住所)

管會打開浮層的欄位:Select(自訂下拉)、Combobox、PeoplePicker(轉發前兩者)、DatePicker(單日 / 日期加時間 / 區間)、TimePicker。觸控用的原生 Select 照原生。各元件規格只放一行指回本段,不另寫。分法看**能不能打字**(字打在欄位裡),不看元件、不看圖示長相 —— user 2026-12-09:「第二個符合我們ds一致的設計語言就照你建議，第三個其實就跟我們如何定義日期欄位一樣吧？如果時間欄位可以打字的話也會跟可以打字的日期欄位一樣吧？這樣才SSOT」。

**一、點欄位(滑鼠 / 觸控)**。欄位 = 外框裡任何地方:空白、已選項目(Tag 本體)、打的字、後綴圖示(箭頭 / 日曆 / 時鐘 / 搜尋圖示都是裝飾、點擊穿透,見上方「點擊穿透」)。

| 欄位 | 關著點 | 開著點 |
|---|---|---|
| 不能打字:Select 不可搜尋、Combobox 不可搜尋或浮層內搜尋(PeoplePicker 多人預設)、DatePicker 不可打字的單日 / 日期加時間、TimePicker | 開 | 關(切換) |
| 能打字、選完會自動關:Select 可搜尋、PeoplePicker 單人、DatePicker 可打字(含日期加時間、要按「確定」的 —— 還沒按確定 = 還沒選完) | 開 | **不關** |
| 能打字、選完不自動關:Combobox / PeoplePicker 多人 `searchIn='trigger'` | 開 | **框裡有打的字 → 不關;沒字 → 關** |
| 日期區間 | 開,換作用端 | 不關,換作用端(`../DatePicker/date-picker.spec.md`「Active-end 機制」) |

- 點外面、`Esc` 一律關。
- **操作項目只做自己的事**:Tag 的 ×、「+N」浮出清單裡的東西,按下不開不關、不搶焦點。一鍵清空 × 見下方二。
- **按下不搶焦點**:能打字的欄位,按在欄位任何地方焦點都留在打字處、不先失焦(不觸發驗證、不 blur);關著時按外框 = 把焦點放進打字處。實作:判準全 DS 一支 `../../lib/pointer-press.ts` `fieldClickToggles`(上表)、`keepFocusOnPointerPress`(握著焦點時不搬)、`FIELD_TRIGGER_OWN_CLICK`(欄位自己的零件);外框點進打字處 = `./field-wrapper.tsx` `focusFieldInputFromChrome`。Select / Combobox / PeoplePicker 經 `../SelectMenu/select-menu.tsx` `handleTriggerClick`,DatePicker 單日經 `handleFieldClick` / `handleFieldMouseDown`;TimePicker 不能打字、照 Radix 原樣切換;區間只開不關、不經判準。
- 來源:規則表 user 2026-12-09「確認我們在這部分的相關行為就只有你列的這兩點與 ant design 不同，且照你建議不會延伸其他不可預期或是壞的副作用，就照你建議」(條件式;第 0 步查出條件不成立後逐題再問);多選那一列:user 2026-12-09「你確定這符合我們一致的設計語言且不違背世界級的設計就照你建議」,採納的是「框裡有字不關，沒字才切換」(協調者轉述的定案)。
- 對照 Ant Design(本 DS 主要對標;rc-select `SelectInput` 按在打字框以外一律擋預設、單選可搜尋開著不切換、多選只在打字框上不切換 <https://github.com/react-component/select/blob/f21e0bde/src/SelectInput/index.tsx#L184-L223>;rc-picker 點欄位一律只開 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/SinglePicker.tsx#L425-L434>、區間同 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/RangePicker.tsx#L471-L487>)。已知不同:① 不能打字的日期欄位我們切換、Ant 只開;② 多選框裡有字時點空白 / Tag 本體 / 後綴圖示,Ant 會關(只有點在打字框上不關),我們不關 —— 我們的打字框撐滿那一列,點在字後面就是點在打字框上,關了會連打的字一起清掉(`../SelectMenu/select-menu.spec.md`「浮層關閉 → 清空」),所以有字時整欄不關(先例 MUI Autocomplete:點輸入框只在沒字時切換 <https://github.com/mui/material-ui/blob/7ee1d7b46a6648742a9fe65e0cec5711d474c453/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1406-L1461>);③ TimePicker 我們不能打字 → 切換,Ant 預設能打字 → 只開(同一條規則,欄位不同)。

**二、一鍵清空 ×**(`clearable`;全 DS 同一顆 `./field-clear-button.tsx` `FieldClearButton`)

- **何時出現**:有值,**或**欄位裡有打的字 —— 字打在欄位裡的那幾種:Select 可搜尋 / PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'`、DatePicker 可打字(打到一半、還不是合法日期也算)。浮層內搜尋框的字在浮層裡,欄位上的 × 不管它。只聚焦不算。
- **按下清什麼**:一律清掉打的字 + 值(單日的日曆草稿、區間兩端一起)。
- **清完之後**:單一值的欄位(Select、PeoplePicker 單人、單日、日期加時間、TimePicker、區間)**一律收起**;多選(Combobox、PeoplePicker 多人)**不收**,反白回第一列(`../SelectMenu/select-menu.spec.md`「一鍵清空之後反白回第一列」K2)。關著時按 × 只清、不打開。
- **焦點**:留在欄位(× 隨清空卸載,卸載前交給欄位 —— `./field-wrapper.tsx` `keepFieldFocusBeforeUnmount`;可打字時 = 打字處)。× 的按下不算「按在外面」(以元件樹認,`../../lib/composite-field-focus.ts` `useOwnTreeEvents`):收起由 × 自己照上一條做,Radix 不再多關一次,consumer 的 `onOpenChange(false)` 只收到一次。
- **讀屏名稱**:每個元件一個名稱,不分「只有字 / 有值」(清除選取 / 清除全部 / 清除日期 / 清除日期區間 / 清除時間,照舊)。【AI 推導】依據:× 不論有沒有值都做同一件事(下方 user 原話「點擊x一律視同…全部清掉」),同一個動作一個名稱;不新增 i18n 鍵,consumer 已覆寫的名稱照樣有效。
- **鍵盤 `Backspace` 清值不收起**(現行;`../SelectMenu/select-menu.spec.md` Keyboard `Backspace` 列):打字中按 `Backspace` 就關清單太突兀;user 的推理也把鍵盤刪除與「點畫面上的 ×」分開看(下方原話)。【AI 推導,維持現狀】
- **DataTable 格**:DS 內建的格編輯器(單選 / 人員 / 日期 / 時間)不開 `clearable`。產品自己的 `renderEdit` 開了的話,× 清完收起 = `onOpenChange(false)` = 結束編輯,跟選了一個值一樣(`../DataTable/data-table.spec.md`「Inline Edit — per-column opt-in」)。
- 來源:user 2026-12-09(逐字):「我猜 ant design 這樣分的理由應該是單選用鍵盤快捷鍵操作可以很容易地把已經輸入的值刪掉，所以通常點擊畫面的x比較常是真的想用來清除值。但是多選可能無法用鍵盤一次清除全部，所以無法視為目的很明顯就是要清除值？可能是這樣？總之如果確認 ant design 的行為是如你所說，我認為可以直接參照 ant,然後我自己是認為使用者可能搞不清楚有選值以及沒選值可能會有的差異，所以點擊x一律視同把輸入文字和已選值這些在輸入框的字全部清掉是最容易理解的？所以x如果因為沒選值而不出現然後選了值又出現反而容易讓使用者困惑吧？例如有選值可以清除輸入中的文字，但沒選值卻無法，這樣不是一種不一致嗎？」。取代 2026-12-09 前「有值才出現」與「單選清完不關、反白回第一列」兩句(舊句出處:`../SelectMenu/select-menu.spec.md` 一鍵清空段,2026-09-30 / 2026-10-07)。
- 對照 Ant Design:有打的字也出現 × <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/hooks/useAllowClear.tsx#L32-L37>;清值同時清字 <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L712-L722>;單選清完關(「Lazy should also close when click clear icon in single select」)<https://github.com/react-component/select/blob/f21e0bde/src/SelectInput/index.tsx#L217-L220>;日期、時間、區間清完關 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/SinglePicker.tsx#L436-L442>、<https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/RangePicker.tsx#L490-L495>。已知不同:DatePicker 打到一半(還解析不成日期)我們有 ×,Ant 沒有 —— 「框裡有字就有」才是一條規則。

**三、打開時焦點去哪**

| 欄位 | 打開時 DOM 焦點 |
|---|---|
| 不能打字 | 浮層裡第一個能操作的地方:清單(Select / Combobox 不可搜尋 → 清單殼,反白在已選或第一項)、浮層搜尋框(Combobox 浮層內搜尋、PeoplePicker 多人預設)、日期格(DatePicker 不可打字、區間;已選 > 今天 > 第一個可選)、TimePicker 第一欄 |
| 能打字 | **留在欄位裡的打字處**(Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人欄位內搜尋、DatePicker 可打字 —— 點欄位任何地方都一樣,含圖示與空白;不先搬進浮層再搶回) |

- 例外:DatePicker 可打字按 `↓` / `Alt+↓` 打開 → 日期格([W3C APG date-picker combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/) 逐字「opened by activating the choose date button or by moving keyboard focus to the combobox and pressing Down Arrow or Alt + Down Arrow」;焦點不進去就走不了日期格。滑鼠那條好用(邊看日曆邊打字),鍵盤那條不能為它犧牲可操作性,所以依「怎麼打開的」分流;2026-09-07 訂,原住 `../DatePicker/date-picker.spec.md`「可輸入模式的開啟行為」)。Combobox `searchable={false}` + `searchIn='trigger'` 停在觸發區(潛在例外,DS 內沒人這樣用)。
- 來源:不能打字進浮層 = user 2026-06-01 #15「拍板 A」(原話只在程式註解 `../SelectMenu/select-menu.tsx` `handleNonSearchableAutoFocus` 上方;規格與治理檔找不到逐字原話);整條收成一處 = user 2026-12-09「接受（建議）」。實作:Popover 預設落點 `../Popover/popover.tsx` `handlePopoverOpenAutoFocus`;能打字的欄位各自擋掉預設(Select / Combobox 欄位內搜尋 `onOpenAutoFocus`;DatePicker 指標打開時日期格不 `autoFocus`、`onOpenAutoFocus` 擋預設)。
- 不是欄位的浮層(DataTable 欄位顯示 / 篩選 / 排序面板、DropdownMenu / ContextMenu)不在本段,落點另案(待辦總帳)。

閘:`scripts/inner-click-outside-dismiss-invariant.mjs`(點欄位內零件不開不關、Combobox 欄位內搜尋有字點框不關)、`scripts/searchable-field-keys-invariant.mjs`(X 族:× 出現條件、單選清完收起、多選不收;C 族:開著點欄位;I 族:打開時換成搜尋圖示、只聚焦不換;K2 多選清完反白、F1 焦點回欄位照舊)、`scripts/datepicker-typeable-open.mjs`(可打字日期:按下零失焦、開著點不關、點圖示焦點留輸入框、打一半點框不驗證、× 清一半的字並收起、`↓` 進日期格);各有兩面對照組。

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

Select / Combobox 的 ChevronDown、DatePicker 的 Calendar、TimePicker 的 Clock = **類型身份 indicator**(「這是什麼欄位」)。**edit 顯示(可互動)/ readonly 不顯示 / disabled 顯示(灰示)**(2026-06-26 user 拍板;readonly = 純值顯示、不可開下拉 → 箭頭會誤導故不顯;disabled 保留對齊原生 `<select disabled>` 灰示箭頭 + MUI [#19833](https://github.com/mui/material-ui/issues/19833)「When the Select is disabled the dropdown arrow is not greyed out」(回報後修成灰示)/ Carbon read-only 指引逐字「de-emphasize or remove icon signifiers」([read-only states](https://www.carbondesignsystem.com/building-blocks/core/patterns/read-only-states);講的是唯讀:本 DS 唯讀取 remove、disabled 取 de-emphasize,AI 推導)/ Accordion M24 precedent):

- edit:`fg-muted`;**readonly:不顯示 indicator**;**disabled:`fg-disabled`**(對齊上方 Icon 色彩原則)
- 不可互動(`pointer-events-none`)——下拉由 select 元素本身觸發
- **字打在欄位裡的欄位,打開時箭頭換成 Search**(2026-12-09 user 選「打開時換成搜尋圖示（建議）」):Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'` 打開時,這格就是搜尋框,類型身份 indicator 換成 Search(同一格、同 `fg-muted`、同大小、`aria-hidden`,開關由欄位的 `aria-expanded` 念);關上換回 ChevronDown。**只聚焦、沒打開不換**(可搜尋 Select 關著時欄位還不是輸入框)。換圖不轉、不做轉場。點它跟點欄位一樣(上方「點欄位開關浮層」:這幾種開著點不關,朝上的箭頭會說「點這裡收起」、說的是做不到的事 —— 換掉箭頭就是為了這個)。這**不是**箭頭換方向(`../../patterns/element-anatomy/item-anatomy.spec.md`「Chevron 方向慣例」禁的是上下兩個箭頭互換),是換了意思。其他欄位照舊:浮層內搜尋(浮層裡已有搜尋圖示)、不能打字的箭頭照舊轉;DatePicker / TimePicker 的日曆、時鐘不轉也不換;載入中照現行(轉圈在 indicator 左邊)。來源:user 2026-12-09 原題「此外這種情境要不要跟ant design 一樣，在focus的時候把箭頭換成搜尋圖示？」→ 查證 Ant 是打開才換、聚焦不換(antd 6.7.3 `if (open && showSearch)` <https://github.com/ant-design/ant-design/blob/bf7ab6fd4f786344d96bc8b818e14bdb09150522/components/select/useIcons.tsx#L76-L84>)→ user 選上句。實作 `../Select/select.tsx` CustomSelect `chevronEl`、`../Combobox/combobox.tsx` `chevronEl`;閘 `scripts/searchable-field-keys-invariant.mjs` I 列。
- **Cell(naked variant)**:**view 態零恆顯 indicator(2026-07-08 user 拍板〔UD-J24〕A 案,推翻 2026-05-10 的 indicator = editable affordance)** —— editable affordance 統一 = hover outline(field.spec.md L4)。Benchmark product-table 域(Ant editable-cells:平時透明框、滑過才出框,[table/demo/edit-cell.tsx#L11-L23](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/demo/edit-cell.tsx#L11-L23);另外三家資料表 / 行內編輯元件的逐家說法與出處見 field.spec.md L6 列)view 態皆純值零 icon;恆顯派僅 Google Sheets Chip/Arrow(spreadsheet 域可選檔位:「Display Style」可選 Chip / Arrow / Plain text,[Google 說明](https://support.google.com/docs/answer/186103?hl=en))。`showDisplayEndIcon` prop 保留為 opt-in 逃生門(spreadsheet-flavored 消費端);cell-registry 6 個 picker 站不再傳、url 站傳 `isEditable === true`(LinkInput 例外 = wrapper 無型別 icon,取 display↔edit 像素對齊;可編輯時另由 `viewEditAction` 畫滑過才出現的「編輯連結」Button text xs —— 那是 action 不是 indicator,見 field.spec.md「naked」核心句的唯一例外)。edit 態 indicator 照舊(本節上方 form 規則);opt-in 時保留(同表單邏輯)
- locked(readonly/disabled)wrapper 並設 `aria-disabled`(disabled 時)——styled-disabled 非原生元素需明告 AT inactive,亦使 axe 正確套用 WCAG 1.4.3 inactive-UI 豁免
- clearable 出現 × 時(何時出現、按了怎樣 → 上方「點欄位開關浮層、清除 ×、打開時焦點去哪」二):clear X 在左，ChevronDown 在右(DatePicker 的 Calendar、TimePicker 的 Clock 同)。**LinkInput** 沒有類型身份 indicator(值的前綴圖示 `icon` 由消費者傳入、DS 不自動依網址判類型 —— 它是值的一部分、在連結裡跟字同色,不是類型身份 indicator,見 `../LinkInput/link-input.spec.md`「值的前綴圖示」):開了 `clearable`、打字狀態框裡有字時 × 在輸入框右側;連結狀態不出 ×(右側照舊是 Pencil),按 × 只清草稿、焦點留在輸入框、照既有規則結算(`../LinkInput/link-input.spec.md`「可清除(clearable)」,2026-11-21)。這幾個元件的 × 是同一顆(`field-clear-button.tsx` `FieldClearButton`:`ItemInlineAction` X + 清空前把焦點交給欄位 —— `field-wrapper.tsx` `keepFieldFocusBeforeUnmount`);PeoplePicker 轉發 Select / Combobox
- **右側元素(clear / chevron / calendar / clock)右緣水平內距 = `--field-px`(12px,SSOT `tokens/uiSize/uiSize.css`),edit / readonly / disabled / view 全 mode 一致**(跟 Input 一致)。**tag 模式特例**:左側內距用四邊等距公式 `(field-height − 2px − tag-height)/2`(sm 3 / md 3 / lg 5;SSOT `field-wrapper.tsx` `fieldTagInsetX`)貼齊 tags、會吃掉右緣,故 tag 容器(含 readonly/disabled)**必 re-assert `paddingRight: var(--field-px)`** 對齊 edit;漏接 = chevron 右緣偏移 bug(2026-06-27 修 Select:354 / Combobox ReadonlyMultiSelect)
- **多行(Combobox tag wrap)垂直對齊**:tags 換行、容器動態變高時,右側 chevron **鎖第一行 tag 中線**(非整體置中)——容器 `items-start` + `ItemSuffix self-start` + `style={{ height: tagHeight }}`(sm 20 / md+lg 24)。同 item-anatomy「列後面的東西:三個位置」的列尾(沒有說明的列 → 對第一行);edit / readonly / disabled 全 mode 一致
- **Tag 自己的 y(2026-09-15 補,像素實測)**:(a) 單行:wrapper `items-center` 把 Tag 置中在內高裡,上隙 = 下隙 = sm 3 / md 3 / lg 5;**Combobox 每個 tag 外的量測 wrapper 必須是 flex 容器**——區塊盒的高度由欄位字型行高(21px)決定,sm 的 Tag(20px)沿基線沉底(上 3.9 / 下 2.1),md/lg 因 Tag 24px ≥ 21 才看不出來(Select 無此 wrapper,一直是正的)。(b) wrap:上下內距 = 同一個公式 `fieldTagInsetY`(3/3/5),**不是**寫死的 `py-1`;第一行 Tag 的 y 恆等於單行的 y,切換 wrap 不位移(舊 `py-1` 差 1px);第二行起以 gap 往下排。這也是 `field.spec.md`「Control area:Inline vs Block」核心原則(「control 第一行內容的中線」都錨在 `field-height/2`)在 tag wrap 上的落地;wrap 總高 = 2px 邊框 + 2×內距 + 列數×Tag 高 + (列數−1)×4px,1 列時 = 尺寸 token(舊 `py-1` 讓 sm/md 多 2px、lg 少 2px)。view(cell 內 showDisplayEndIcon)與 edit/readonly/disabled 同一套。**表格自動行高的格內 Tag 區**(單選標籤 / 多選 / 多人;2026-11-28 BL-045):整區只佔第一行 —— 上下各收 (第一行高 − Tag 高) ÷ 2,檢視的第一行 = 格子的第一行盒 `--table-first-line`、編輯的第一行 = 編輯框框內一行字(盒高 − 2 × 框寬),單列與換行第一列都在第一行中線、列距不變、不把列撐高、進編輯不位移(`field-wrapper.tsx` `nakedCellTagAreaInsetView` / `nakedCellTagAreaInsetEdit`;規則 = `../DataTable/data-table.spec.md`「四、行高模式」第一行規則;閘 `data-table-invariants.mjs` I14 / I1–I4)。閘:`scripts/tag-field-vertical-inset.mjs` I1(單行對稱)/ I2(wrap 第一行 = 單行)/ I3(Tag 內文字對稱)/ I4(四邊等距),含對照組。

## Select 顯示模式

Select 支援兩種顯示模式（`display` prop）：

| 模式 | edit | readonly / disabled | 適用場景 |
|------|------|---------------------|---------|
| `plain`(預設) | 原生 select 純文字 + ChevronDown | 跟 Input 一致（純文字 + 標準 padding） | 狀態、類別等文字選項 |
| `tag` | Tag + 隱藏 select overlay + ChevronDown | Tag + tagPadding | 需要視覺標記的選項（顏色標籤等） |

`plain` 模式可搭配 `startIcon`(代表 value 的圖示,如狀態 icon;2026-05-01 由 `text` 改名 `plain`,rationale 見 `select.spec.md`)。

`selectedItemRenderer` 設定時優先於 plain / tag 預設呈現,且 **4 mode(edit/view/readonly/disabled)共享**(共享 contract (a),見下方)— view 態渲染 renderer 輸出(值內容),無 chrome 無 chevron。

`tag` 模式在觸控裝置(`NativeSelect`)的 edit 用 hidden select overlay,Tag 用 `pointer-events-none`,點擊穿透到 select(`../Select/select.spec.md`「tag 模式」;桌機由自建觸發欄位開 SelectMenu。Combobox 不分裝置只有自建浮層、沒有這層 overlay,`../Combobox/combobox.spec.md`「單一路徑（不分裝置）」)。右側元素右緣 = `--field-px`(見上方「右側元素」canonical;tag 模式 readonly/disabled 必 re-assert)。

tagPadding 只在有 Tag 時才套用。Placeholder/空值狀態使用 fieldWrapper 的標準 `--field-px`(`px-[var(--field-px)]`)padding，確保文字與邊框有足夠間距。

---

## endAction（Inline Action）

右側可互動元素，用於操作動作（清除內容、顯示密碼等）。

使用宣告式 API：

```tsx
<Input endAction={{ icon: X, label: '清除', onClick: handleClear }} />
```

Field 內部用 `<ItemInlineAction>`(`patterns/element-anatomy/item-anatomy.tsx` 共用元件)渲染 — 跟 Sidebar / TreeView / DropdownMenu 的 inline action **完全同一套** canonical 實作,不再有「每個 host 自己複製 18 行 button JSX」的漂移。

- 共用規則見 `patterns/element-anatomy/inline-action.spec.md`(canonical SSOT,2026-04-24 自 item-anatomy 抽出;Field endAction 屬 neutral host 支)
- Helper 規格與 API 見 `item-anatomy.spec.md` 的「Inline action 共用元件」節
- Field host 必須傳 `size={size}` 給 `<ItemInlineAction>`(field 不在 `RowSizeContext` 內,需明確覆寫)

Icon 色彩遵循 Inline Action 統一規則:預設 `fg-muted`,hover 時 `foreground`。

- disabled / readonly 模式不渲染 endAction
- 條件渲染即可——消失後不佔位,input 自然擴展
- 下拉箭頭不屬於 endAction,屬於 Select / Combobox

**特例:Tag dismiss**——Tag 的 dismiss button 需要 chromatic hover bg(跟 tag 的 solid variant 色相一致),不是中性的 neutral-hover。2026-05-01 起改消費 `ItemInlineActionButton` + `hoverBgClassName` override prop 套色相 token(消除原自刻 `<button>` 繞 DS infra 的 tech debt),詳見 `tag.tsx` TagDismiss 註解。

**Escape hatch**(10% case config 表達不出時):每 Field host 提供 `endSlot?: React.ReactNode`,規則 SSOT 見 `patterns/element-anatomy/inline-action.spec.md`「Escape hatch」節。

---

## View — 值呈現(mode="view",Model A;2026-07-16 原 `display` 更名)

每個 Field 元件以 `mode="view"` 渲染分支把 raw value 格式化為純展示輸出(取代過往 `XxxDisplay` 子元件;唯一現存 cross-component view primitive 是 PeoplePicker 的 `PersonDisplay`)。**幾何**:`view×default` = edit 幾何減 chrome 與左內距(留 `py`/`h-field` 與右側,左側歸 0、值齊標籤)——見上方「軸一 view mode」。

View 的消費者:
- **DataTable cell**:cell-registry 根據 `meta.type` 選對應 Field 元件並傳 `mode="view"`(variant="naked";2026-07-16 cell「disabled」態廢除,鎖定用 `editable:(row)=>false`)
- **InlineEdit view 態**:委派 `<Control mode="view">` 取格式化,幾何由 InlineEdit 外包的 `fieldViewGeometry` 給(見上方「InlineEdit ≠ mode ≠ variant」(a))
- **Field readonly 模式**:內部使用相同的格式化邏輯

**LinkInput / PeoplePicker 預設 view 路徑不包 wrapper**(code 為準,2026-07-16 明文;左緣跟包 wrapper 的純顯示一樣齊標籤,2026-10-21 起不再是例外):LinkInput `mode="view"` 預設(`showDisplayEndIcon=false`)= 裸 span/anchor(`fieldDisplayTextClass` + truncate),**不消費** `fieldWrapperStyles` / `fieldViewGeometry` —— view 值是可點擊連結,inline 嵌入取 flush 呈現(`showDisplayEndIcon` 這一族(Select / Combobox / DatePicker / TimePicker / LinkInput / PeoplePicker)預設 false 的理由:**檢視態只顯示值,跟表格 2026-07-08 A 案同一方向** —— `field.spec.md`「L6 Cell trigger indicator」記錄儲存格檢視態不常駐型別圖示(那是紀錄、不是 user 原話,而且那次問的是表格儲存格,不是表單)。user 2026-11-17 對決策頁 r10 第 6 題③沒有留言,同日在對話回「我把我有意見的部分都留言了，沒意見的部分照你建議」= 採 AI 建議甲「維持預設不畫」,行為不變);`showDisplayEndIcon=true` opt-in 才包 `fieldWrapperStyles(view × resolvedVariant)` 取 cell view↔edit 像素對齊。PeoplePicker 預設 view 同模式(裸 `PersonDisplay`/`MultiPersonDisplay`)。詳 `link-input.tsx` / `people-picker.tsx` docblock。

### null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流)

> **user verbatim**:「table cell 不可編輯的空值,單獨不可編輯的 display 的空值,單獨的 readonly 的空值都用"-";單獨可以編輯的 edit 輸入框的空值則是 placeholder;table cell 內可編輯的 display 的空值就是為空」+「我從頭到尾哪裡有說要用全形的」。

空值符號 = **半形 hyphen `-`(U+002D)**,**非**全形 em dash `—`(U+2014)。分流看 **surface × 是否可編輯 × mode**(SSOT 機械層 = `field-context.ts` `useFieldEmptyDisplay()` + `EMPTY_DISPLAY` 常數 `field-wrapper.tsx`;全 Field family view/readonly/disabled 空值渲染必經此 hook,**禁**直接引 `EMPTY_DISPLAY` 常數):

| 情境 | 判準 | 空值顯示 | 依據 |
|---|---|---|---|
| 不可編輯 — standalone view / readonly | mode ∈ {view, readonly} 且非可編輯 table cell | **半形 `-` + `text-foreground`** | 唯讀資料「此欄無值」明示;Ant ProTable `columnEmptyText` 預設 `'-'`(https://github.com/ant-design/pro-components/blob/master/src/table/Table.tsx)|
| 不可編輯 — table cell(readonly cell)| `surface==='table-cell'` 且 `isEditable===false` | **半形 `-`** | 同上;非可編欄位視同唯讀資料 |
| **可編輯** — table cell view 靜止態 | `surface==='table-cell'` 且 `isEditable===true` 且 mode='view' | **全空白 `''`** | 可編輯格空著就是空著(MUI X 同:值為 null 時 `valueToRender?.toString()` 得 undefined、格子不放字,[GridCell.tsx#L322](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/cell/GridCell.tsx#L322)、[#L644-L647](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/cell/GridCell.tsx#L644-L647));表格密集時「-」海 = 視覺噪音。空 editable cell 的 affordance = hover outline(field.spec.md L4),非佔位符 |
| **可編輯** — form / panel edit 輸入框 | mode='edit' 且非 table cell | **native placeholder** | 標準表單輸入提示;「hover 才顯 placeholder」十路查證零家採用,**禁** |
| **可編輯** — table cell edit / focus | `surface==='table-cell'` 且 mode='edit' | **全空白**(DataTable cell 不接 placeholder)| 與上一列「可編輯格空著就是空著」同一條:編輯中的格子也不放提示字 |

收斂式:`surface==='table-cell' && isEditable ? '' : '-'`(可編輯 form edit 走 native placeholder,不經此 hook)。`isEditable` 由 DataTable cell registry 經 `FieldSurfaceEditableProvider` boolean context 注入(standalone / form 無此 context → 預設 false → `-`)。

**readonly native input 兩派統一**(2026-07-08):Input / Textarea 的 readonly **空值** 改走 view-span 顯 `-`(原走 native `<input readOnly>` 吐 native placeholder / 空白);readonly **有值** 仍走 native input 保留選取/複製語意。NumberInput 早已 `resolvedMode !== 'edit'` 統一走 span,無需改(readonly 的 span 外框照「Focus 行為」仍是 tab stop:`field-wrapper.tsx#readonlyTabStopProps`,與 Select 類唯讀觸發器同一支)。「有值」判定(2026-07-14 補註,dual-model consensus;不改空值顯 `-` 規則本身):uncontrolled(只傳 `defaultValue`)同樣算有值 —— 機械層 = `useControllable` 內部 resolved value(defaultValue 初始 + 打字寫回,native element 由 `value={resolved}` 內部驅動)+ form.reset() bridge(HTML reset 不發 input event → uncontrolled 掛 form `reset` listener 把 resolved 歸位 defaultValue),切 view / readonly(native element unmount/remount)後判定與 DOM 真值一致、不顯 stale 值;controlled 純 passthrough 行為不變。

**空值符號顏色**(2026-07-09 user 拍板〔UD-J02〕verbatim「「-」代表的是不可編輯只拿來供檢視的值所以應該跟readonly 的value同樣顏色吧」):不可編輯「-」= `text-foreground`(同 readonly value 色,非 placeholder 提示的裝飾語意);disabled → `text-fg-disabled`(M24)。SSOT helper = `field-context.ts` `fieldEmptyColorClass(resolvedMode)`,全 Field family view/readonly/disabled 空值 span 消費(禁散寫 `text-fg-muted`)。

**例外表**(唯一去處,禁散落各元件 spec):
- **boolean** → 顯示 unchecked 狀態(非空白非 dash)
- **disabled** → 同該情境上文字(`-` 或空白)+ `text-fg-disabled`(M24:disabled 顯著性 > muted)
- **Select display 傳 `placeholder`** → 顯 placeholder 而非 dash/空白(`select.tsx` `emptyText = placeholder ?? emptyDisplay`,2026-07-08 codify — 原為 spec 未載明的 code 行為)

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

---

## 共享 contract(2026-05-12 Stream C — Selected renderer / Placeholder vocabulary / Cell surface)

**(a) Selected value renderer**:rich display(avatar+name/icon+label)元件**必**提供 consumer renderer slot,**view/readonly/disabled/edit** 4 mode 共享同一 renderer(禁 edit-only)。`Select.selectedItemRenderer`(4 mode 已全接 — 2026-07-08 A 案回歸修正,view/readonly/disabled 的 ReadonlyDisplay 消費 renderer 輸出;renderer 輸出屬「值內容」,view 態照常渲染,與 affordance 分層見 `field.spec.md` L6)/ `Combobox.tagRenderer`(edit 已接;view path 走 ComboboxTagStack 預設 Tag,consumer tagRenderer unify 仍 deferred,見 `combobox.tsx` 檔頭 `@renderer-symmetry-allow`;現行唯一 tagRenderer consumer = PeoplePicker,其 view 走 MultiPersonDisplay 不經此 path,無實際丟失)/ PeoplePicker 走 `PersonDisplay`+`MultiPersonDisplay`+`Combobox.tagRenderer`。同一 value identity 不可因 mode 改變而丟失 renderer 資訊。

**(b) Placeholder vocabulary**(3 props 對 3 UI state,**不可混用**):
- `placeholder` — trigger empty(沒選值,例「請選擇人員」)— 空值時告訴使用者「這格要選什麼」,選了就消失
- `searchPlaceholder` — search input hint(例「搜尋人員…」)— 下拉裡的搜尋框還沒打字時的提示
- `emptyText`/`noResultsText` — filtered menu 無結果(例「沒有人員」)— 篩完一筆都不剩時清單位置顯示的文案

**禁**:wrapper 把 `emptyText`(search-empty)接到 trigger-empty。trigger empty 只有 `placeholder` 一個名字(Combobox 預設「選擇…」);舊名 `emptyPlaceholder` 2026-11-15 移除、不留舊名(0.x 相容政策 = `../../../ds-canonical/references/props-naming.md`「相容政策」)。升版對照:`emptyPlaceholder="…"` → `placeholder="…"`。Hook `post_edit_contract_dispatcher.sh`(lib `_field_controls_contracts.sh`,contract b)擋 `emptyPlaceholder` 這個名字寫回 DS 元件程式。

**(c) Cell surface metrics**:Field family 在 cell 內**禁** hardcode padding(`tagAreaPaddingLeftPx={isEmpty ? undefined : 8}` 反 pattern)。改 **`FieldSurface` context**(`'form' | 'toolbar' | 'table-cell'`):`useFieldSurface()` 取值,`<FieldSurfaceProvider surface="table-cell">` 自動套於 `cell-registry.resolveCellComponent`。Consumer 用 `surface === 'table-cell'` 顯式 query(取代 `variant === 'naked'` heuristic)。**risk mitigation**:`avatar.left = cell.left + computed(--table-cell-px)`,禁再加 magic 8px(double-count)。**Token scope**:`--table-cell-px/py` 是 DataTable-scoped metric(CSS 定義在 `data-table.css`,Field naked variant 是 DataTable cell substrate sub-component 故 cross-path reference 不算真 cross-component)，因此**不**升 `tokens/layoutSpace/` canonical。Hook `post_edit_contract_dispatcher.sh`(lib `_field_controls_contracts.sh`,contract c)寫入當下擋。

**(d) View×default = edit 幾何減 chrome 與左內距 SSOT**(2026-07-16 Model A;左側 2026-10-21 照 user C1 甲回到 2026-05-13 Path Ⅰ 的齊標籤):default `mode='view'` = 保留 size 軸 `h-field-*`、上下內距(多行留 py)、上下 1px 透明邊與右側,拔 border/bg(透明),**左內距與左邊框歸 0** → 值齊標籤(與上方「軸一 view mode」段同一 canonical);InlineEdit read↔edit 零跳由 `fieldViewGeometry` 外包補位。真要包 chrome 走 `readonly` 或 `showDisplayEndIcon=true` opt-in。**Impl**:`field-wrapper.tsx` view×default compound(`bg-transparent border-y-[length:var(--field-border-width)] border-r-[length:var(--field-border-width)] border-transparent !pl-0`,透明邊的寬度讀 `--field-border-width`(1px;`../../tokens/uiSize/uiSize.spec.md`「Field 外框寬與框內字線」),高度與右側由 base + size 軸保留)+ `fieldViewGeometry(size, multiline)` helper(InlineEdit view 態幾何 SSOT)。世界級對照:Bootstrap [`.form-control-plaintext`](https://github.com/twbs/bootstrap/blob/main/scss/forms/_form-control.scss)(上下保留、左右 0)+ Salesforce [`.slds-form-element__static`](https://github.com/salesforce-ux/design-system/blob/master/ui/components/form-element/base/_index.scss)(無左右內距)。機械鎖:`scripts/inline-edit-view-geometry-invariant.mjs`(多行 view 上下內距 = Textarea edit 上下內距、兩邊都是 `--field-control-py-*` 的契約;注:hook `post_edit_contract_dispatcher.sh`(lib `_field_controls_contracts.sh`)的 contract (d) 為 field-px token 檢查,非本條)。純顯示 × 兩種標籤位置(值左緣 = 標籤左緣、標籤左緣、第一行中線、標籤是 span)由 `scripts/reading-context-invariant.mjs` G1-V 在 CI 逐格量;`scripts/field-text-left-edge-invariant.mjs` 另量其中一部分格子的「值左緣 = 控件左緣」。

**(e) View typography canonical**(2026-05-14 user I2 + codex M31 verdict):Field family view path **必** consume `fieldWrapperStyles` size variants typography token — `sm/md → text-body`(14px line-height 1.5)/ `lg → text-body-lg`(16px)。**禁**:LinkInput / Select / Combobox 非 D-path 的 bare-span 直接 render 無 font-size class(瀏覽器 default 字體);**必**包 `text-body` (sm/md) / `text-body-lg` (lg) class。這維持跨 Field family view 視覺尺寸統一(歷史 anchor:user 抓 LinkInput view 字體跟其他 Field 不一致 = SSOT 違反 漏接 typography token)。**Impl**:LinkInput / Select / Combobox / DatePicker / TimePicker / PeoplePicker non-D-path bare-span 加 size-aware text class(helper = `fieldDisplayTextClass`)。【AI 推導 2026-11-16:PeoplePicker 原本不在這張清單上,預設檢視態(裸 `PersonDisplay`)因此沒套字級,名字吃外層的 16px,同一顆控件 `showDisplayEndIcon=true` 卻是 14px(A100);照本條「Field family view path **必** consume」補上,規則本身沒改。】機械鎖:`scripts/field-view-font-size-invariant.mjs`(六個元件 × `showDisplayEndIcon` 兩值 × 三種 size × 有值 / 空值,放在字級刻意不同的外層裡,量值文字的 computed font-size 與字形框高度,必須等於本條的字級)+ `scripts/field-view-typography-invariant.mjs`(四模式 story 的 view 字級 = edit 字級)。

---

## 字數計數(`maxLength` / `showCount`;2026-11-26,本段是唯一住所)

Input / Textarea 開 `showCount` 時顯示字數(`../Input/input.spec.md`、`../Textarea/textarea.spec.md` 與 `./field.spec.md` 的說明 slot 只指過來)。

- **位置**:畫在 Field **說明那一行的右端** —— 說明在左、計數靠右;說明換行時計數停在第一行的右端。**沒有說明時那一行只有計數**(一樣靠右)。錯誤說明照舊在下一行。不佔標籤行的右端(那是 `./field.spec.md`「Field 次要 action 的預留位置」)。不在 Field 裡時,控件自己在框下 4px(= Field 欄內 `gap-1`)畫同一行(只有計數)。純顯示(`mode="view"`)與表格格(naked)不畫。出處(M36):user 2026-11-26 第五輪決策卡 C7 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」(選項是 AI 擬的)。世界級同一個位置:Material Web 的計數跟說明文字在同一個 `supporting-text` 容器、排在說明後面,沒有說明也照樣畫,兩者都沒有才不畫(<https://raw.githubusercontent.com/material-components/material-web/main/field/internal/field.ts>)。
- **長相**:有上限「12 / 100」、沒有上限「12」;字級與顏色 = FieldDescription(`text-body` / `text-fg-secondary`,停用 `text-fg-disabled`,`./field.spec.md`「樣式規範」表);數字等寬(`tabular-nums`,同 TimePicker / Pagination 的數字),打字時寬度不跳;說明 ↔ 計數 = `gap-x-3`(同表 label ↔ control 的水平間距)【AI 推導 2026-11-26:等寬數字與間距沿用 DS 既有值】。**超過上限**(下一條)時計數改 FieldError 的錯誤色(`text-error-text`),格式不變(「120 / 100」);停用優先(M24),唯讀不變色(使用者改不了,不報錯)。
- **上限與超過上限**(2026-12-01 改寫,BL-139 乙;出處:user 2026-12-01 回第二份決策頁「…然後決策頁其他的部分照你建議」,這一題的建議是乙「兩種都給,預設擋住,產品可開『可以超打』」,選項與建議是 AI 擬的;研究出處登記在待辦 BL-139。2026-11-26 版「沒有超過上限這一態」是【AI 推導】,不是 user 定的,這一版取代它):
  - **上限** = 控件的原生 `maxLength`(不另開數字參數,命名照 HTML)。
  - **預設擋住**:`maxLength` 交給原生欄位,打到上限擋住不能再打(瀏覽器原生行為,貼上的字超過會被截掉)。打字擋住的行為與上限以內的畫面跟 2026-12-01 前相同;外部給的值本來就超過上限時的樣子改了,見下方「超過上限」。【AI 推導 2026-11-26,照世界級多數:Material Web 把上限交給原生欄位(`maxlength=${hasMaxLength ? this.maxLength : nothing}`,<https://raw.githubusercontent.com/material-components/material-web/main/textfield/internal/text-field.ts>);Carbon TextArea 字元模式 `textareaProps.maxLength = maxCount`(<https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/TextArea/TextArea.tsx>);Polaris TextField 原生 input 帶 `maxLength`(<https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/TextField/TextField.tsx>)】
  - **可以超打**(`allowOverLimit?: boolean`,預設 `false`;Input / Textarea):`maxLength` 不交給原生欄位,貼上的字整段進來、可以繼續打,使用者自己刪到上限以內 —— 給「先貼再刪」的欄位(活動說明、從文件貼進來的摘要)。世界級兩派並存:擋住 = 上面三家;可以超打 = GOV.UK Design System(「The user can enter more than the character limit, but are told they've entered too many characters. This lets them type or copy and paste their full answer, then edit it down.」,<https://github.com/alphagov/govuk-design-system/blob/bf8032fa75e1b9194913a4c02a7453d8454d458b/src/components/character-count/index.md#L38>)、GitHub Primer Textarea(`characterLimit`「When the limit is exceeded, validation styling will be applied.」,<https://github.com/primer/react/blob/013ab3078785ee90afe8a7562576fe0a26001b96/packages/react/src/Textarea/Textarea.tsx#L61-L64>);兩種都給 = Ant Design(`count.max`「Different from the native `maxLength`, it will be marked warning but not truncated」,<https://github.com/ant-design/ant-design/blob/db85db4dd90eafac0d4f3847e591b84a00c61265/components/input/index.en-US.md#L96-L104>)。DS 照 Ant 的形狀:預設擋住、一個參數打開。**名字**過 AGENTS.md 命名三重 test【AI 推導 2026-12-01】:(1) DS 既有布林開關用 `allow*`(`allowDownload` / `allowTime` / `allowPinchZoom`),「上限」= limit;(2) 「over limit」指「字數超過上限」這件事:GOV.UK 的文案鍵 `charactersOverLimit`(<https://github.com/alphagov/govuk-frontend/blob/186a1fc79cd8de364de3509ff5cac95de935f4c5/packages/govuk-frontend/src/govuk/components/character-count/character-count.mjs#L505-L508>)、Primer 計數狀態 `isOverLimit`(<https://github.com/primer/react/blob/013ab3078785ee90afe8a7562576fe0a26001b96/packages/react/src/utils/character-counter.ts#L14-L15>);(3) 全 DS 沒有別處用 `OverLimit`;`overflow` 在 DS 已是「放不下的項目收進選單」(`renderOverflowMenu` 等)而不用。
  - **超過上限**(字數 > 上限,只在可編輯的框;可以超打時打超過、或外部給的值本來就超過(原生 `maxLength` 不截程式給的值)—— **同一個狀態只有一種樣子**,兩種模式都一樣):計數當下改錯誤色(上一條「長相」;即時回饋,不是錯誤訊息)。紅框 + 錯誤說明「超過上限 N 字」照 DS 驗證時機:**離開欄位**(或送出)時才出現,開始編輯就收掉,再離開再驗(`./form-validation.spec.md` 規則 1 / 2 / 5 / 6;指標按著時離開的,等這一下按完才出現,同一支 `../../lib/press-settle.ts`)。GOV.UK 打超過當下就紅框(「The input shows a red border only when the user tries to enter more than the character limit.」,<https://github.com/alphagov/govuk-design-system/blob/bf8032fa75e1b9194913a4c02a7453d8454d458b/src/components/character-count/index.md#L87-L91>)、Primer 超過當下就套 validation styling(<https://github.com/primer/react/blob/013ab3078785ee90afe8a7562576fe0a26001b96/packages/react/src/Textarea/Textarea.tsx#L61-L64>),DS 不跟(M23:DS 自己的驗證時機先於外部)。那一行:在 Field 裡經 FieldContext `registerControlError` 畫在 Field 的錯誤區(同 LinkInput「錯誤說明」,使用端自己的 `<FieldError>` 有字時只畫使用端那行);單獨用畫在計數那一行下面(框外那一層在那一行出現過後一直留著,收掉時輸入框不重掛)。**送出時算錯**:`useFormValidation` 送出時把超過上限的欄位當格式錯誤(`./form-validation.spec.md`「Submit 驗證」);不用 hook 的表單自己比 `value.length > maxLength`。純顯示與表格格不報(表格格的錯誤由表格顯示)。【AI 推導 2026-12-01:研究「不用問的部分」(待辦 BL-139);錯誤句與讀屏句的字 AI 擬】
- **數法**:值的 `.length`(UTF-16 碼元)—— 與原生 maxLength 擋字的數法同一種,計數與擋字永遠一致(一個表情符號可能算 2)。
- **開關預設關**:只設 `maxLength` 不會自動出現計數,要 `showCount`。【AI 推導 2026-11-26:Carbon `enableCounter = false`(<https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/TextArea/TextArea.tsx>)、Polaris `showCharacterCount`(<https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/TextField/TextField.tsx>)、Ant `showCount` 預設 false(<https://ant.design/components/input>)三家要另外打開;Material Web 設了上限就自動出現(計數條件只看字數與上限,<https://raw.githubusercontent.com/material-components/material-web/main/field/internal/field.ts>)】
- **讀屏**:輸入元素的 `aria-describedby` 依序接說明、計數(計數那一格的 id = FieldContext `countId`)、「超過上限」那一行(出現時;同時是 `aria-errormessage`);那一格裡看得見的「12 / 100」對讀屏隱藏,念整句「已輸入 12 字,上限 100 字」,超過上限時念「已輸入 120 字,超過上限 20 字」(跟錯誤色同一個判斷)。字數變了、停下來 1 秒而且焦點還在這個輸入元素上,才以禮貌模式念一次目前的整句;播報區照 DS 既有形狀(sr-only + `role="status"` + `aria-live="polite"`,一直掛著只換字,`../SelectMenu/select-menu-removal-status.tsx`),放在計數那一格**外面**(放裡面的話描述會連播報一起念兩次)。「焦點還在」以輸入元素的 id 判斷:單獨用(不在 Field 裡)又沒給 `id` 時,開了計數的控件自動給輸入元素一個 id,單獨用一樣會念;沒開計數照舊不給。【AI 推導 2026-11-26:停頓 1 秒取 Carbon TextArea 字元模式的延遲(`counterMode === 'word' ? 2000 : 1000`,<https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/TextArea/TextArea.tsx>;Carbon 用 assertive,DS 照既有播報區一律 polite,理由同 `../../lib/drag-announcements.ts`「播報的禮貌等級 = polite」);只在聚焦時念同 Polaris(`aria-live={focus ? 'polite' : 'off'}`,<https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/TextField/TextField.tsx>)】
- **機制**:控件經 FieldContext `registerControlCount` 把字數交給 Field(同 `registerControlError` 的做法,`./field.spec.md`「FieldContext」表),Field 把說明那一行換成「說明 + 計數」;「超過上限 N 字」那一行經 `registerControlError`;實作 `./field-count.tsx`(`useControlCharCount` / `useControlOverLimit`)。送出時的判斷:輸入元素掛 `data-over-limit`(值 = 那一句),`useFormValidation` 讀它。沒開計數的 Field,說明照舊是欄裡的直接子元素,DOM 與畫面都不變。
- **閘**:`scripts/link-input-error-text-invariant.mjs` C 組(同一支閘守「控件交給 Field 畫在欄裡的一行」:錯誤說明是 E 組)—— C1 說明那一行右端 / C2 沒有說明只有計數 / C3 打字更新與上限擋字 / C4 讀屏關聯與禮貌播報 / C5 單獨用(含沒給 id 也會念)/ C6 超過上限:可以超打、計數當下變色、讀屏句、還在欄位裡不報錯、擋住模式的外部超過值同一種樣子 / C7 離開欄位才報錯(Field 錯誤區一行、紅框、aria) / C8 開始編輯收掉、刪回上限恢復 / C9 單獨用那一行、`useFormValidation` 送出時算錯;`--selftest` 對照組 M6–M20 必紅。範例:`../Textarea/textarea.stories.tsx`「在 Field 內」(有說明 + 計數、沒有說明只有計數、「分享摘要」先貼再刪 = `allowOverLimit`)。

---

## 邊界案例(家族共用 pointer)

- **極長輸入溢出**:由各元件 spec own — Input 超寬走原生水平捲動(`input.spec.md`「邊界(內容超寬)」)、Textarea 內容超出時 native 內部捲動 / view 態隨內容增高(`textarea.spec.md`「極長文字」)。
- **常見誤解 — disabled 時 label 該隱藏?**:不隱藏 — label 保留但變灰(`FieldLabel` disabled 灰化、required 星號同步 `text-fg-disabled`,SSOT `Field/field.spec.md`);停用原因由外部 Tooltip / help text 承擔(見「disabled 的停用原因」)。

## 表單驗證原則

詳見 `Field/form-validation.spec.md`。

## 選值控件的狀態 API 共同理由(Dim 26)

各選值控件「Controlled-only rationale」/「Open-pair rationale」段的**共同理由**只住本段;各元件只寫自己的內部狀態、已知需求與例外,並指回本段。

- **value 軸 controlled-only**(Combobox / DatePicker / TimePicker / SelectMenu):Consumer 幾乎一定有外部 state(form library / app state),強制 controlled 消除 ambiguity
- **open 軸不開 controlled `open`**(Select / Combobox / DatePicker / TimePicker)的世界級對照:Radix Popover([radix-ui.com/primitives/docs/components/popover](https://www.radix-ui.com/primitives/docs/components/popover))/ Ant Select([ant.design/components/select](https://ant.design/components/select))/ MUI Select([mui.com/material-ui/api/select](https://mui.com/material-ui/api/select/))皆提供 controlled `open` — 它們是泛用 primitive / library,必須支援任意 orchestration;本 DS 是 opinionated form control,無真實 consumer 需求前不為「可能性」付受控成本(Rule-of-3)

## 禁止事項

- ❌ 不在 disabled input 內放 info icon——停用原因由外部 Tooltip 或 Form help text 承擔
- ❌ 不在 input 尾部放 error 狀態 icon——邊框顏色已傳達 error
- ❌ endAction 不可傳入 ReactNode——使用 InlineActionConfig 宣告式 API
- ❌ endAction 的 inline action 不可省略 `aria-label`（即 `label` 欄位）
- ❌ 不可編輯 view / readonly 空值用全形 em dash `—` 或 `text-fg-muted`——半形 `-` + `text-foreground`(「-」是供檢視的值,同 readonly value 色;disabled → fg-disabled);可編輯 table cell view 空值為空白(見「null / undefined 值」分流表)
- ❌ Field 的 readonly 模式不可用於 DataTable cell——readonly 有底色和 wrapper 開銷，table cell 用 `mode="view"`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `agent-panel.spec.md`
- `checkbox.spec.md`
- `circular-progress.spec.md`
- `combobox.spec.md`
- `data-table.spec.md`
- `date-grid.spec.md`
- `date-picker.spec.md`
- `element-anatomy.spec.md`
- `field-control-group.spec.md`
- `field.spec.md`
- `form-validation.spec.md`
- `inline-edit.spec.md`
- `input.spec.md`
- `item-anatomy.spec.md`
- `link-input.spec.md`
- `motion.spec.md`
- `number-input.spec.md`
- `overlay-surface.spec.md`
- `people-picker.spec.md`
- `rating.spec.md`
- `segmented-control.spec.md`
- `select-menu.spec.md`
- `select.spec.md`
- `slider.spec.md`
- `steps.spec.md`
- `switch.spec.md`
- `textarea.spec.md`
- `time-picker.spec.md`
- `uiSize.spec.md`
