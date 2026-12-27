---
component: Rating
family: self-contained
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isMatrixHeavy
benchmark:
  - Ant Design Rate: github.com/ant-design/ant-design/tree/master/components/rate
  - MUI Rating: github.com/mui/material-ui/tree/master/packages/mui-material/src/Rating
---

# Rating 設計原則

## 定位

Rating 是**離散 1–5 分評分元件**——使用者對商品、服務、體驗給出 1 到 max（預設 5）顆**整星**；已提交的分數或平均分則以**精簡版**「★ 4.7 (12,843)」唯讀展示。

**實作基礎**：自建的離散星等控件，icon 預設 lucide-react `Star`。可以點的評分畫 `max` 顆星；唯讀是另一條渲染分支（`rating.tsx` readOnly 分支：一顆實心星 + 數值 + 選填評論數）。各狀態的畫面、行為與 `role` 見「Interactive vs ReadOnly」。

**Layout Family**:非 4-Family Model —— **self-contained primitive**(獨立視覺,無 slot 結構,類似 Switch / Checkbox / Badge / CircularProgress)。

---

## 何時用

- **送出評分**（interactive）：餐廳評論、地圖店家評論、電商購物完後「幫這次服務評分」的送出前狀態，使用者點一顆整星
- **展示評分**（readOnly）：商品列表的 `★ 4.7 (12,843)`、評論列表每則評論的作者給分 `★ 5`、Airbnb 房源總分
- **後台商品管理**：店家自己給商品的推薦星等（interactive）

## 何時不用

| 情境 | 改用 | 原因 |
|------|------|------|
| 純資訊標記（「熱門」「Beta」「新品」）| `Tag` | Rating 是量化 1–5 分，不是分類標籤;文字分類標記走 Tag(Badge 僅 count/dot 兩模式,無文字承載) |
| 非 1–5 的連續數值（音量、亮度、價格範圍）| `Slider` | Rating 是離散 tier，Slider 是連續值 |
| 二元喜歡 / 不喜歡（thumbs up/down、like）| `Switch` 或自組 icon button | Like 是 binary，Rating 是 graded 1–5 |
| 多維度評比（服務 / 品質 / 速度 各 5 分）| 自組多個 Rating 縱向排列 | 單一 Rating 只表達單一維度 |
| 進度顯示(任務完成度、上傳進度) | `ProgressBar`(linear)/ `CircularProgress`(circular,有 value) | Rating 不是進度指標,別誤用星星做「完成 4/5 步」|
| 已提交固定分數但可跳轉「看詳情」| readOnly Rating + 旁邊 Button/Link | Rating 本身不點擊跳頁 |

---

## Props

| Prop | 型別 | 預設 | 說明 |
|------|------|------|------|
| `value` | `number` | — | 當前評分（controlled，0 ~ `max`）。可以點的評分遇到小數會四捨五入到整顆顯示；唯讀照原值顯示一位小數（見「邊界案例」） |
| `defaultValue` | `number` | `0` | uncontrolled 預設值;表單 `reset()` 後回到它 |
| `onChange` | `(value: number) => void` | — | 評分改變 callback（滑鼠點星或在縫裡確認預覽都給整數；鍵盤從目前值 ±1） |
| `max` | `number` | `5` | 滿分星數（上限見「禁止事項」） |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | 尺寸，星高與字級見「Size」。沒寫就跟 Field、表格 surface size、所在區域給的那一檔（區域清單 → `../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」），都沒有才用 md；解析序同 Input 類，住 `../Field/field-controls.spec.md`「Field context cascade」表 size 列。Switch / Checkbox 自帶 fallback 'md'、不接 surface size，Rating 不是那樣 |
| `readOnly` | `boolean` | `false` | 唯讀：一律顯示精簡版（一顆實心星 + 數值 + 選填 `count`），不響應 hover / click / 鍵盤。`<Field mode="readonly">` 與 `<Field mode="view">` 內自動成立 |
| `count` | `number` | — | 唯讀時接在數值後、括號內的評論數，加千分位（`12843` → `(12,843)`）。可以點的評分不顯示 |
| `disabled` | `boolean` | `false` | 完全停用 |
| `loading` | `boolean` | `false` | 暫時性等待(fetch / save in flight)——視覺同 disabled(composite 整塊 dim)、`aria-busy`;詳「Loading canonical」段 |
| `icon` | `LucideIcon` | `Star` | 自訂 icon（極少用；禁止換成 Heart / ThumbsUp，見禁止事項） |
| `aria-label` | `string` | — | standalone `readOnly` 時必填，要說出分數（畫面上有評論數就一起說），例：「平均評分 4.7 星，共 5 星，12,843 則評論」 |

---

## Size

**元件只有內容高,列高交給所在的列**(同裸 Switch / 裸 Checkbox):可以點的評分根節點高度 = 星的高度;唯讀精簡版高度 = 星與文字行高的較大者;都不吃 `--field-height-*` 容器。
- **Field 裡**:由 Field 控件槽的 `min-h-field-* + items-center`(`../Field/field.tsx`)撐出跟其他欄位一樣的列高並置中。
- **Field 外的列**:由列自己(`items-center`)決定,評分不撐高列。
- **用哪一檔 = 跟所在容器**:Field、表格 surface size、列的尺寸(sm 列星 20、md / lg 列星 24 —— 與行內頭像同一張表);沒有任何容器尺寸的獨立擺放才用預設 md。

**放進一段文字的行框裡**(表格格子、一般段落,不是 flex 列 / Field 槽;同 Avatar,`../Avatar/avatar.spec.md`「放進一行字裡」):
- 可以點的評分根元素靠行頂(`align-top`):星列沒有字,照基線放時盒底坐在字的基線上,那一行底下會多出字母下伸那一截。唯讀精簡版有字,照字的基線放,不加。
- 比一行字高的星列(md / lg 星 24 放進 21px 的行)要置中、不撐高那一行,由那一行的主人收:水平 DescriptionList 的值 → `../DescriptionList/description-list.spec.md`「標籤與值的對齊」;Field 槽與 flex 列本來就由列置中。星列寫著自己的標記 `data-rating-stars` 與星高 `--rating-star-size`(= 上表的星高),那一行的主人用它算收法;唯讀精簡版不帶。

### 可以點的評分（`max` 顆星）

| Size | 星(= 元件高) | 使用時機 | 配對 field |
|------|------------|---------|-----------|
| `sm` | 20px | Field sm、sm 列(緊湊清單、表格 sm) | field sm |
| `md` | 24px | **預設**。一般表單、md 列、獨立擺放 | field md |
| `lg` | 24px | Field lg、lg 列 | field lg |

### 唯讀精簡版（一顆星 + 數值 + 評論數）

**星 ↔ 數值的縫三個尺寸都是 `gap-1` 4px —— Rating 內只有一種縫**:可以點的星與星之間、唯讀精簡版的星與數值之間都是 4px;數值與括號內評論數之間是一個文字空格(3.4–4.2px),三者同一個節奏(user 2026-09-27 問「我覺得星號與文字gap應該跟這個一樣都是4px吧？」,對「全部 4px」的建議回「照你建議」)。
- 一手先例:Fluent 2 的精簡版評分,16px 星 + 12px 字的縫也是 4px([useRatingDisplayStyles.styles.ts](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-rating/library/src/components/RatingDisplay/useRatingDisplayStyles.styles.ts))。
- 不套 Button 的 icon + label 間距(8px):那是動作鈕的表,評分是資料。

| Size | 星 | 數值與評論數字級 | 元件高 | 星 ↔ 數值 | 使用時機 |
|------|----|----------------|--------|----------|---------|
| `sm` | 16px(`ICON_SIZE.sm`) | `text-body`(14px) | 21px(行高) | `gap-1`(4px) | Field sm 唯讀、sm 列(商品卡、評論列表旁) |
| `md` | 16px(`ICON_SIZE.sm`) | `text-body`(14px) | 21px | `gap-1`(4px) | **預設**;Field md 唯讀、md 列 |
| `lg` | 20px(`ICON_SIZE.lg`) | `text-body-lg`(16px) | 24px | `gap-1`(4px) | Field lg 唯讀、lg 列 |

字級走 Field 家族的顯示字級 helper(`../Field/field-wrapper.tsx` `fieldDisplayTextClass`:lg → `text-body-lg`,其餘 `text-body`)。

### 為什麼不完全對齊 `--field-height-*`

- **理由**:評分是「嵌在一列中的小控件」,跟裸 Switch、裸 Checkbox 同一個模型 —— 列高由宿主供給(Field 控件槽、表格格子、列)。吃固定容器會把 Field 外的列撐高,對命中零幫助(命中盒 = 星)。Slider 不同:它的根就是拖曳的命中面,高度即命中區,所以仍吃 `h-field-*`(`../Slider/slider.spec.md`「一種視覺,多種容器尺寸」:size「只控 root 容器外高」)。
- **同類元件多數也這樣**:根沒有高度,對齊交給表單列 —— [MUI Rating](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Rating/Rating.js)、Ant Design([Rate](https://github.com/ant-design/ant-design/blob/master/components/rate/style/index.ts) 沒有高度,由 [Form.Item](https://github.com/ant-design/ant-design/blob/master/components/form/style/index.ts) 置中)、[Fluent 2](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-rating/library/src/components/Rating/useRatingStyles.styles.ts)。把容器綁到控件高的是少數([Element Plus](https://github.com/element-plus/element-plus/blob/6eceaa5e3ef606d7ae6fdeb6c26e146ccd3bc621/packages/theme-chalk/src/rate.scss#L7-L14)),本 DS 不跟。

**xs 退役(2026-09-27)**:沒有 `xs`。容器拿掉後 xs 與 sm 的星同為 20px,沒有差別(user 2026-09-27 原話「這個xs是你這一兩天生的吧？而且這個設計也沒經過我同意吧？如果上述兩個問題都為真，那就應該直接整個移掉吧？然後應該是整個rating xs都移掉吧？」)。升版對照:`size="xs"` → `size="sm"`(`../../../ds-canonical/references/props-naming.md`「相容政策」)。閘 `scripts/tools/rating-field-size-invariant.mjs`(尺寸解析序、無容器 class;meta test `scripts/tests/tools/test-rating-field-size-invariant.mjs`)。

### 為什麼不完全對齊 icon tier — 可以點的星對齊 **Avatar inline**(2026-04-21 AR48 canonical)

**可以點的評分**,每顆星對齊 `item-anatomy` 的 inline Avatar 尺寸(sm 20 / md 24 / lg 24),**不走 icon tier**(16/16/20):一顆星 = 一個資料點,是 filled shape 的「主要資料視覺」,與同為 filled 的 Avatar 同尺寸,在 row 裡視覺重量才對齊;icon tier 留給次要的 affordance(Input startIcon / Button iconOnly)。一手先例落在同一區間:Ant Design 20px([rate/style/index.ts](https://github.com/ant-design/ant-design/blob/master/components/rate/style/index.ts))、MUI medium 24px([Rating.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Rating/Rating.js))。

**唯讀精簡版不在此例外內**:它的星是數值旁的圖示,照上方「唯讀精簡版」表走 icon tier(16/16/20)。

### 放入 Field 的可組合性

Rating 可直接塞進 `<Field>`,套用 Field 的標籤、說明與錯誤。
- **驗證**走 `useFormValidation`(`../Field/form-validation.spec.md`:blur + submit)。錯誤由 `form.errors` 驅動,不用 `rating === 0` 立即判 —— 那會讓還沒碰過的欄位一開始就紅框。
- **送出鈕**:需要填的只有評分時,沒給分就停用(該 spec「Submit Button 狀態」第三列「需要填的欄位只有一個」,優先於「新建」)。Rating 的「沒有值」是值域內的 0(本檔「邊界案例」),所以用 `soleRequiredField: { name: 'rating', emptyValue: 0 }` 指名。
- **送出成功** → Toast「評分已送出」(該 spec「A11y 預設 › Submit 成功宣告」),同一欄切唯讀。

完整可執行版(含送出鈕與 Toast)= 本元件展示「包在 Field 內」:

```tsx
const [submitted, setSubmitted] = useState(false) // 送出成功 → 切唯讀;<form>、送出鈕與 <Toaster /> 見展示「包在 Field 內」
const form = useFormValidation({
  initialValues: { rating: 0 },
  soleRequiredField: { name: 'rating', emptyValue: 0 }, // 沒給分時 submitDisabled = true
  validate: { rating: (v) => (v === 0 ? '請至少給 1 星' : undefined) },
  onSubmit: () => { setSubmitted(true); toast({ variant: 'success', title: '評分已送出' }) },
})

<Field required invalid={!!form.errors.rating} mode={submitted ? 'readonly' : 'edit'}>
  <FieldLabel>整體滿意度</FieldLabel>
  <Rating {...form.getInputProps('rating')} />
  <FieldError>{form.errors.rating}</FieldError>
</Field>
```

- 列高由 Field 控件槽供給,consumer 不需另外調 min-h(見「Size」)。
- `aria-invalid` 與 `aria-errormessage`(有錯時指向 FieldError)自動接在 `role="slider"` 上(同 `../Field/form-validation.spec.md`「A11y 預設」),視覺錯誤提示由 FieldError 承擔。
- 送出驗證失敗時焦點移到評分:`getInputProps` 的 `name` 落在可聚焦的根節點上(該 spec「可執行層」v1 邊界 (b))。
- `getInputProps` 帶的 `onKeyDown`(規則 4 Escape)與元件自己的方向鍵並存:先跑 consumer 的,再跑元件的。
- `<Field mode="readonly">` 內的 Rating 自動變成唯讀精簡版;送出後就是這樣切換。

---

## 整顆與精簡版 — 兩條規則(2026-09-26;規則 1 = AI 建議、user 採納,規則 2 = user 原話,兩條的原話見各條「來源」)

1. **可以點的評分只有整顆。** 沒有半顆設定(`precision` prop 已移除):滑鼠點哪一顆就是那一顆的整數,鍵盤每按一下 ±1。`value` 若帶小數,畫面四捨五入到整顆(`Math.round`:2.5 → 3 顆、4.4 → 4 顆),不畫半顆、不照比例填色。
   來源:AI 建議「可以點的只給整顆」,user 以自訂回覆同意(原話見規則 2 的「其他照你建議」);user 更早的原話「所以我一開始才跟你說要不就是全部都是整數，要不就是全部都可以0.5，甚至直接提供整數也完全沒問題」。
2. **唯讀一律精簡版。** 一顆實心星 + 數值(取一位小數)+ 選填評論數,例「★ 4.7 (12,843)」。不畫 `max` 顆星,所以唯讀沒有半顆、也沒有照比例填色的問題。
   來源:user 原話「唯讀直接一律給精簡版就好吧？搞得這麼麻煩幹嘛？其他照你建議」(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`「09-26 第三輪回覆」評分條)。

**一手對照**(2026-09-26 讀釘版原始碼):
- 規則一:[SAP Fiori](https://github.com/SAP/openui5/blob/86316a9a26813b06733a6eb8127c40b4c2630bdc/src/sap.m/src/sap/m/RatingIndicator.js)「Half-values can't be selected by the user.」、[UI5 Web Components](https://github.com/SAP/ui5-webcomponents/blob/5529f5dc2aa697c9152ca73f5b0c0211bd0b557e/packages/main/src/RatingIndicator.ts) 同樣選不了半顆;[MUI](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Rating/Rating.js)、[Ant Design](https://github.com/ant-design/ant-design/blob/4a39f54842eade4e565ab336ef6097cd7e723cdd/components/rate/index.en-US.md) 可以自己打開,但預設也是整顆 —— 本 DS 不提供這個開關。小數四捨五入到整顆同 MUI 預設的 `precision = 1`。
- 規則二:唯讀精簡版 = Fluent `RatingDisplay` 的 `compact` + `count`([RatingDisplay.types.ts](https://github.com/microsoft/fluentui/blob/a51547435d0a5c4a0fb15c2996c3d3efea5b49dd/packages/react-components/react-rating/library/src/components/RatingDisplay/RatingDisplay.types.ts#L21-L29))。Fluent 另拆一個元件、`compact` 預設關,Ant 的唯讀則是同一個元件加 `disabled`([index.en-US.md#L41](https://github.com/ant-design/ant-design/blob/4a39f54842eade4e565ab336ef6097cd7e723cdd/components/rate/index.en-US.md#L41)) —— 把精簡版定為唯讀的**唯一**呈現是 user 的決定,不是世界級共識,照實記錄。

---

## Interactive vs ReadOnly

| Mode | 觸發 | 畫面 | 行為 | ARIA |
|------|------|------|------|------|
| **interactive**（預設）| `readOnly={false} && disabled={false} && loading={false}` | `max` 顆星,只有整顆 | hover 預覽、click 設值、預覽亮著時點縫 = 確認預覽值(見「命中區」)、鍵盤 Arrow Left/Right/Up/Down ± 1、Home=0 / End=max(必填的下限見「清除」)、Focus ring | `role="slider"` + `aria-valuenow/valuemin/valuemax` + `aria-valuetext`（`{value} 星，共 {max} 星`,見「A11y 預設」)+ `tabIndex={0}` |
| **readOnly** | `readOnly={true}`、`<Field mode="readonly">` 或 `<Field mode="view">` | 精簡版:一顆實心星 + 數值 + 選填 `(count)` | 純顯示，不響應 hover / click / 鍵盤 | `role="img"` + accessible name（standalone `aria-label` **必填**,要說出分數）|
| **disabled** | `disabled={true}` 或 `<Field disabled>` | `max` 顆星,整塊淡化(`opacity-disabled`) | 不響應 | `role="img"` + `aria-disabled="true"` |
| **loading** | `loading={true}` | 同 disabled | 不響應;跟 disabled 差在語義,見下方判斷法 | `role="img"` + `aria-busy="true"`(screen reader 宣告「忙碌中」) |

**判斷法**:
- **送出前 = interactive**,**送出後 / 顯示他人評分 / 平均分 = readOnly**:展示也用 interactive 的話,使用者會以為可以改別人的分數。
- **唯讀不畫 `max` 顆星**:看得到一排星星的只有可以點的評分(以及它的 disabled / loading)。
- **loading 跟 disabled 視覺相同但語義不同**:loading = 暫時性(正在取得既有評分 / 正在儲存);disabled = 業務規則(例:評分期限已過)。screen reader 用 `aria-busy` 與 `aria-disabled` 區分。

### 清除

- **選填**:再點目前那一顆 = 清回沒評(0),預覽一起收掉,看得到五顆空星;鍵盤按 `Home` 或退到 0 同效。
- **必填(`<Field required>`)**:評過就不能清 —— 再點同一顆不變,鍵盤最低停在 1。
- 來源:user 2026-12-22「02-045照你建議」(建議 = 必填不能清、選填再點同一顆清除)。同款做法:Ant Design Rate 預設 `allowClear`「Whether to allow clear when click again」([ant.design/components/rate](https://ant.design/components/rate))。

### 命中區 = 每顆星自己的盒,零外擴;縫裡點下去 = 確認正在預覽的值

- **每顆星的命中目標 = 包住 icon 的那個 `<span>`**(`rating.tsx` `StarIcon`),盒**等於 icon 自己的盒**(sm 20×20、md / lg 24×24)。沒有 `-inset`、透明 border 或 `hitSlop`:契約 `../../../ds-canonical/references/hit-area-canonical.md` 禁止在元素之外長出一圈吃指標的東西。
- **星形 glyph 比盒小是對的,不是漏洞**:圖示是裝在裡面的內容,可以比命中區小、不得比它大。命中若貼著 glyph 的輪廓,星角之間的凹口會變成看得到卻點不到的死區。
- **縫** = 星與星之間的 4px(`gap-1`),不屬於任何一顆星:
  - 指標從某顆星移進縫時,那顆星的預覽**照舊亮著**;只有指標離開整個元件才收掉預覽(`onMouseLeave` 掛在容器)。
  - **預覽亮著時在這裡點下去 = 確認正在預覽的值**(由容器的 `onClick` 處理;點在星上時由星自己處理,不會重複送出)。預覽正好等於目前的分數時,點縫裡分數不變、也不會清掉(清除只認點在那一顆星上)。預覽亮著時容器也是手形游標,與星同一個游標。
  - 沒有預覽時(指標從元件外直接落進縫、還沒碰到任何一顆星)點下去,值不變。
  - 這不是某顆星外擴,是容器「確認目前預覽」;縫屬於 Rating 自己的容器,底下沒有別的可點目標可搶【AI 推導】。
  - **量畫面或寫測試時,每次都先把指標移出整個元件、讓它回到靜止**:上一次留下的預覽會改變畫面,也會改變點縫的結果,量到的就不是這一次的。
- 來源:「可點的元件:滑過讓它有變化的位置點下去要觸發」(user「1. 我同意」);縫裡點下去 = 確認預覽值是 AI 建議、user 未另提(`governance/planning/2026-09-25-interaction-and-hover-remediation.md` N50 列與「09-26 第三輪回覆」評分條)。
- 同向先例:[MUI Rating](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Rating/Rating.js) 點下去也是寫入「正在預覽的值」,它靠整排的橫向位置換算,所以沒有縫。

### Loading canonical(composite 元件 opacity pattern)

Rating 是**複合 element**(多顆星共同組成一個值),loading 走**整塊淡化**,**不**套 skeleton、**不**放 spinner:
- **為什麼不 skeleton**:星星數是 schema(`max=5`)不是 data,loading 中消失會讓人以為星星數本身在變
- **為什麼不 spinner**:會與 readOnly 圖示混淆
- 唯讀精簡版 loading 同樣整塊淡化 + `aria-busy`

API 同 Field 家族的 `loading?: boolean`,只有畫法不同(其他欄位是 endAction 的 spinner,`../Field/field-controls.spec.md`)。

---

## 視覺 Token

| Role | Token | 色值（light） | 說明 |
|------|-------|--------------|------|
| Filled star | `var(--warning)` | yellow-6 | 本 DS 評分語意的固定黃色，不隨互動色 primary 變動；可以點的填色星與唯讀精簡版那一顆星同色 |
| Empty star | `var(--divider)` | 中灰（= `--color-neutral-4`）| 未填的星,與分隔線同級的淡填色【AI 推導】。只出現在可以點的評分(唯讀精簡版沒有空星) |
| 唯讀數值 | `text-foreground` | `--color-neutral-9-opaque`(實色) | 精簡版的數值(取一位小數),`tabular-nums` |
| 唯讀評論數 | `text-fg-secondary` | `--color-neutral-8` | 精簡版括號內的評論數,千分位 |
| Hover 預覽 | 改 `fill`（不改尺寸） | — | interactive 時 hover 把游標所在星之前（含）的星填色預覽（只有整顆）；星星尺寸不變 |
| Focus ring | `:focus-visible`(全域規則,無 class)+ `rounded-md` | — | 鍵盤 focus 時整個 Rating 容器(貼著星列的內容盒)顯示全域外描邊（往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」);**per-star 無 ring / border / outline**,由容器統一承擔 |
| Gap between stars | `gap-1` | 4px | 可以點的星與星之間的間距，不隨 size 變化 |
| Disabled | `opacity-disabled` + `cursor-not-allowed` + 星 `pointer-events-none` | — | 整體降透明度,星不收事件;容器留著接指標只為了掛禁止符號(`ds-canonical/references/hit-area-canonical.md` 滑過原則一-3「停用的用禁止符號」) |

### Star icon 無 stroke outline

**Rating 是純 fill-only shape**:每顆星明確設 `stroke="none"`(Lucide Star 預設帶 `currentColor` 輪廓,保留會讓 filled 星星多一層深色 outline),唯讀精簡版那一顆同樣。空星靠 `--divider` 的 fill 與 canvas 對比區隔,不補 outline。

### 為什麼用 `--warning`（黃色）而不用 `--primary`

黃星是本 DS 的評分語意:使用者在同一產品內以相同色相辨識評分,換成互動色 primary(藍、綠、紫)會與一般選取狀態混淆。`--warning`(yellow-6)在這裡是評分慣用色,**非 status color** —— documented 例外(見 `color.spec.md`),不是每個元件都能這樣共用。

---

## A11y 預設

- **interactive**：`role="slider"` + `aria-valuenow={value}`(四捨五入後的整數,見「邊界案例」)+ `aria-valuemin={0}` + `aria-valuemax={max}` + `aria-valuetext={`{value} 星，共 {max} 星`}`(換語言經 I18nProvider `rating.valueText`,函式 `(value, max) => string`)+ `tabIndex={0}`；鍵盤 Arrow Left/Right/Up/Down ± 1、Home = 0、End = max（完整 WAI-ARIA slider keyboard pattern；必填的下限見「清除」）
- **readOnly**：`role="img"` + accessible name。畫面上的數值與評論數是 `aria-hidden` 的顯示文字，**可存取名稱要自己說出分數**（畫面上有評論數就一起說）。standalone（無 Field）時 `aria-label` 必填，例：`aria-label="平均評分 4.7 星，共 5 星，12,843 則評論"`。無 tabIndex
  - `Field` 內:`aria-labelledby` 同時指向 `FieldLabel` 與數值文字(`rating.tsx` 唯讀分支),名稱念成「滿意度 4.7」(有評論數時連括號一起:「滿意度 4.7 (12,843)」—— 被 `aria-labelledby` 直接指到的節點即使 `aria-hidden` 也納入名稱,accname 演算法)—— 只指欄位標籤會只聽到「滿意度」、聽不到分數(`aria-labelledby` 優先於 `aria-label`)
- **disabled / loading**：`aria-disabled="true"` / `aria-busy="true"` + 星 `pointer-events-none`(容器 `cursor-not-allowed`,見「視覺 Token」Disabled 列)。`role="img"` 沒有 `aria-valuetext`,分數同 readOnly 要在名稱裡:`Field` 內自動念成「滿意度 3 星，共 5 星」;standalone 沒給 `aria-label` 時念「3 星，共 5 星」,有給就照給的念(要自己說出分數)
- **說明**：`Field` 內自動 `aria-describedby` 接 `FieldDescription`,四種狀態都接
- **單顆星** `aria-hidden`：內部點擊目標是 `<span role="presentation" aria-hidden>`（非 interactive element，避免與外層 `role="slider"` 形成 axe nested-interactive 違規），語意由父層 role 獨自表達

## 禁止事項

- ❌ **不用其他色相填充**（藍 / 綠 / 紫 / 紅）——評分的色相固定，理由見「為什麼用 `--warning`（黃色）而不用 `--primary`」
- ❌ **不換成 Heart / ThumbsUp / ThumbsDown icon**——那是 like / dislike 的 binary 表達，不是 graded rating。愛心用 `Button iconOnly startIcon={Heart} pressed={liked}`
- ❌ **standalone `readOnly` 不給 `aria-label`**——畫面上的「4.7 (12,843)」對螢幕閱讀器隱藏，可存取名稱沒說出分數就讀不出來
- ❌ **不在唯讀精簡版旁邊再手寫數值或評論數**——數值由元件顯示、評論數走 `count`；自己再拼一次 `<span>` 會重複顯示，字級與間距也不跟 `size` 走
- ❌ **不把平均分放進可以點的評分**——4.7 會被四捨五入畫成 5 顆，而且使用者會以為點下去能改平均分；展示一律 `readOnly`
- ❌ **interactive 狀態下不與 `Field` 的 `Label` 分離超過一個 section**——使用者要清楚「這個評分屬於誰 / 哪個面向」
- ❌ **`max` 不設超過 7**——超過使用者無法快速掃視，若需更細分度改用 Slider（連續 0–100）

## 邊界案例

- **value = 0 / 未評分**:可以點的評分全空星照常渲染(`--divider` fill);唯讀顯示「★ 0」。兩者都不做特殊 empty state。
- **非整數 value**:可以點的評分四捨五入到整顆顯示(`Math.round`:2.5 → 3 顆、4.4 → 4 顆);唯讀照原值取一位小數(4.25 → 「4.3」,整數不補小數:4 → 「4」),小數點固定是 `.`、不跟語系。
  - 鍵盤起點與讀屏念的值也是四捨五入後的整數(4.7 → 畫 5 顆、按左鍵 → 4、`aria-valuenow` = 5),畫面、鍵盤、讀屏三者同一個數(`rating.tsx` `wholeValue`)。
- **滑鼠停在星上時按方向鍵、`Home`、`End`:收掉滑鼠的預覽,畫鍵盤改好的分數**(0.1.0-beta.168);滑鼠再動一下(不必換一顆星)才畫回預覽。最後一次操作的說了算,跟日期區間的預覽同一條(`../DatePicker/date-picker.spec.md`「滑鼠與鍵盤,最後一個輸入贏」)。【AI 推導】
  - 同款做法(2026-12-27 讀發行檔):[Zag](https://www.npmjs.com/package/@zag-js/rating-group/v/1.49.5) `dist/rating-group.machine.js:85-104` 每一種按鍵都先清掉滑過的值再改;[Mantine](https://www.npmjs.com/package/@mantine/core/v/9.9.2) `esm/components/Rating/Rating.mjs:129-134` 按鍵改了就畫新的值。
  - 不照的做法:[MUI](https://www.npmjs.com/package/@mui/material/v/9.6.0) `Rating/Rating.js:449-453`(「Give mouse priority over keyboard」,連送出去的也是滑鼠那一顆)、[Ant 的 Rate](https://www.npmjs.com/package/@rc-component/rate/v/1.0.2) `es/Rate.js:164`(分數改了,畫的還是滑鼠那一顆)。讀屏念的是新分數、畫面不動,看的人不知道有沒有改到。
  - 清回沒評之後滑鼠還在那一顆上動,不把預覽畫回來(看得到空星,見「清除」);換一顆星或按過鍵才有。
  - 變成載入中、停用、唯讀時預覽也收掉;滑鼠走了再變回可以點,不畫舊的那一顆。
- **超界 value**:可以點的評分 `> max` 全滿、`< 0` 全空,鍵盤增減恆 clamp 0–max;唯讀先 clamp 到 0–max 再顯示(`max=5` 時 7 → 「★ 5」)。
- **count**:只在唯讀顯示,以執行環境語系加千分位(`toLocaleString()`,`12843` → `12,843`);`count={0}` 顯示「(0)」;不傳就不顯示括號。可以點的評分忽略 `count`。
- **readOnly + disabled / loading 同時成立**:仍是精簡版,整塊淡化(`opacity-disabled`)+ 對應的 `aria-disabled` / `aria-busy`。游標維持一般箭頭,不用禁止符號:唯讀的值本來就不能操作,不是「停用的控件」(`ds-canonical/references/hit-area-canonical.md` 滑過原則「四、其他東西滑過不變」)【AI 推導:照第四條】。
- **Dark mode**:`--warning` / `--divider` / `--foreground` / `--fg-secondary` semantic token 自動 adapt,Rating 不 own dark token。

## 相關

- **`Slider`**(`../Slider/slider.spec.md`) — 連續數值選擇（0–100、音量、亮度、價格區間）；離散 tier 用 Rating。高度模型也不同,見「為什麼不完全對齊 `--field-height-*`」
- **`Tag`** — 靜態文字分類標記（「熱門」「Beta」「NEW」）
- **`Switch`** — 二元 on/off。Rating 是 graded，Switch 是 binary
- **`Button iconOnly + pressed={liked}`** — 愛心 / like 的正確實作
- **Color token 例外** — 星色與 warning 狀態共用 `--warning`,見「為什麼用 `--warning`（黃色）而不用 `--primary`」
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/rating.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `field-controls.spec.md`
- `form-validation.spec.md`
- `uiSize.spec.md`
