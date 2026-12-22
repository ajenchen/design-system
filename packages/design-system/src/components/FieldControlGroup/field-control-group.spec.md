---
component: FieldControlGroup
family: self-contained
variants: {}
sizes: {}
traits: []
# traits: [] rationale(2026-05-15 audit Dim 29 fix):layout-primitive,no trait variants(border-collapse only)。
# 對齊 spec frontmatter schema completeness — 即便 N/A 也明示 empty array + rationale comment,避免 audit gap。
benchmark:
  - Ant Design Space.Compact: github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts
  - Bootstrap input-group: github.com/twbs/bootstrap/blob/v5.3.3/scss/forms/_input-group.scss
  - Chakra UI Group + InputGroup: github.com/chakra-ui/chakra-ui/blob/main/apps/www/content/docs/components/input.mdx
---


# FieldControlGroup 設計原則

## 定位

**Layout Family**:self-contained(form composition layout-primitive,非 4-Family element layout — 對齊 frontmatter `family: self-contained`)。

**多個 Field controls 視覺接合成一個 input frame**(border-collapse pattern)。命名對齊 ButtonGroup 的 `<X>Group` idiom(X = button → ButtonGroup;X = field control → FieldControlGroup),**但兩者機制不同**:ButtonGroup 是 gap 分離群組(`flex gap-2`,子按鈕之間留 8px),本元件才是 border-collapse 接合(負 margin 重疊 border,子無 gap)。

**自建 + 理由**:Radix 沒有對應 primitive;shadcn 現有 `ButtonGroup`(<https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/button-group.tsx#L8-L13>)也能把 input / select / button 接成一條,但做法是拿掉相鄰子元素的左框線(`border-l-0`),hover 不提升層級、disabled 不降層 —— 本 DS 的子 control 要各自保留完整 border(hover / error / disabled 都畫在自己的框上),所以自建。對齊 [Ant `Space.Compact`](https://ant.design/components/space#spacecompact)(verified source)mechanism + [Bootstrap `.input-group`](https://getbootstrap.com/docs/5.3/forms/input-group/)(verified SCSS)idiom 自建。

## 何時用

- 兩個語意連動的 control 視覺一體(電話 = 國碼 + 號碼;金額 = 幣別 + 數字)
- DataTable 進階篩選 row(field + operator + value)
- Search input + Submit button
- Phone / address 多段輸入

## 何時**不用**

- 單一 control(直接用 Field 即可)
- 多個獨立 fields 垂直排列 → 用 `FieldGroup`
- 同一 question 多 options(Checkbox 群組)→ 用 `CheckboxGroup` / `RadioGroup`
- children 之間要有間距(非接合)→ 不用 FieldControlGroup,改一般橫排,間距照 `layoutSpace.spec.md` 規則決定:並列的輸入框之間照規則 5(起迄一組 `gap-2`、不同組 `gap-4`)

## 近親分界

| 元件 | scope | 視覺 | 語意 |
|--|--|--|--|
| `FieldGroup` | 多 Field 垂直堆疊 | gap 分離 | layout primitive |
| **`FieldControlGroup`** | 多 control 橫向接合 | border collapse | layout primitive(本元件)|
| `RadioGroup` / `CheckboxGroup` | 1 question 多 options | 各自獨立 | semantic group(ARIA role)|
| `ButtonGroup` | 多 Button 分組 | gap 分離(`flex gap-2`) | layout primitive(**不同 mechanism**,非 border-collapse 接合) |

## API

```ts
interface FieldControlGroupProps extends HTMLAttributes<HTMLDivElement> {
  width?: 'hug' | 'fill'      // 預設 'hug' = inline-flex;'fill' = flex w-full(撐滿 parent)
}
```

**改名紀錄**(2026-11-15;user 2026-11-11 回覆「尺寸:甲」,甲 = 決策頁選項原文,AI 擬、user 選:「寬度一律叫 width,可以填 "fill"(撐滿)、"hug"(跟內容)或數字;……舊名字保留一個版本,畫面不變。」):
撐滿原本叫 `block`(借自 Ant Space.Compact `block`,[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/space/index.en-US.md#L78);外部的名字蓋過了 DS 自己的 `fill` / `hug`,audit-r7 INV-06 / M23),改成全 DS 共用的 `width="fill"`,同一組 class。「舊名字保留一個版本」那一句已被 user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」取代(0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」):`block` 已移除、不留舊名。
命名規則住 `ds-canonical/references/props-naming.md`「尺寸參數」。

**子元件支援 list**(對齊 Ant Space.Compact 限定 list 策略,verified)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/space/index.en-US.md#L64-L74)):
- ✅ Input / NumberInput / Select / Combobox / DatePicker / DatePicker.Range / Button
- ❌ Field(包 Field 進 group 語意亂)/ FieldGroup(垂直 vs 橫向衝突)/ 純 Layout primitive

## 行為機制(verified Ant compact-item.ts L21-92)([來源](https://github.com/ant-design/ant-design/blob/5632e40fceabdbcdfef7e536158aaf404898c867/components/style/compact-item.ts#L30-L58))

1. **子保留 border + radius**(不 strip)
2. **鄰接子負 margin 重疊 border**:`> * + * { margin-left: -1px }`(border 寬度疊在一起 = 視覺 1 條線)
3. **Z-index 提升** for active control(避免被鄰接 border 蓋)
   - default `z-index: 2`
   - hover `z-index: 3`(default 2 / hover 3 與 Ant 同值)([來源](https://github.com/ant-design/ant-design/blob/5632e40fceabdbcdfef7e536158aaf404898c867/components/style/compact-item.ts#L30-L46))
   - focus / focus-within `z-index: 4` —— 比滑過高一層(2026-11-13 起)。只把聚焦那一格抬到最高是 Bootstrap 的做法(聚焦 `z-index: 5`、滑過不抬)([來源](https://github.com/twbs/bootstrap/blob/9062790fdb2379593a2973416dc5a3bfb203e4e3/scss/forms/_input-group.scss#L49-L53));誰在上、為什麼、來源見「States」的「聚焦 / 開著壓過滑過」
   - 成員自己的浮層開著(成員外框帶 `data-field-open`)`z-index: 4`(與聚焦同一層)—— 本 DS 自己的一條(2026-11-12 加;AI 推導,依據是本 DS 的欄位規則,不是引自上面兩家):浮層開著時焦點常已搬進浮層、`focus-within` 不成立,但那一格仍維持聚焦的框(規則住 `../Field/field.spec.md`「Field state machine SSOT」),不抬高就會被 `-ml-px` 疊上來的鄰居蓋掉一邊
   - disabled `z-index: 0`(只限成員本身帶原生 `[disabled]` 的;停用的 Select / NumberInput 不降,見「States」下方「選擇器覆蓋範圍」)
4. **Border radius 規則**:
   - 第一個子:右側 radii = 0(`rounded-r-none`)
   - 中間子:全 radii = 0(`rounded-none`)
   - 最後一個:左側 radii = 0(`rounded-l-none`)
5. **Container display**:default `inline-flex`(`width="hug"`)/ `width="fill"` → `flex w-full`
6. **Items align**:`items-stretch`(同高)

## Width 配置 canonical(W-A,對齊 Ant)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/space/demo/compact.tsx#L23-L24))

**子 controls 自管 width**:
- Fixed:`<Select width={140}>`(欄位自己的寬度軸收數字 = px,`../Field/field-controls.spec.md`「寬度軸(width: fill / hug)」)
- Flex:`<Input className="flex-1">`
- 混合 OK(filter row 典型:fixed + fixed + flex)

**禁止**:不開 `Cell` wrapper —— 子 control 直接用自己的 `width` / `className="flex-1"` 控寬即可;多包一層會讓 wrapper 變成接合選擇器(`[&>*]`)命中的直接子元素,圓角與框線接合就破了(見「Loading / Empty / 驗證」的「子必 direct child」)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/space/index.en-US.md#L84-L88))。

## Size

**FCG 不暴露 `size` prop**:本元件只負責 border-collapse 接合(border / radius / z-index),不傳遞 size 給 children(無 Context Provider / 無 cloneElement)。未實作的 group-level size 不預佔 API。Children 的尺寸完全由 child 自己決定 — 以下來源;都沒有時是所在區域的預設(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」):

**繼承 Field 尺寸**(包進 Field 當 control slot):children 各自透過 `useFieldContext().size` 讀外層 `<Field>` 的 size(是 Field 的 context,不是 FCG 的)。
```tsx
<Field size="lg">
  <FieldLabel>電話</FieldLabel>
  <FieldControlGroup>  {/* 各 child 自動繼承外層 Field context size */}
    <Select width={80} options={codes} />
    <Input className="flex-1" />
  </FieldControlGroup>
</Field>
```

**Standalone 逐一設尺寸**:**逐一給每個 child 設 `size`**。
```tsx
<FieldControlGroup>
  <Select size="md" width={120} options={fields} />
  <Input size="md" className="flex-1" />
</FieldControlGroup>
```

**進 Popover**:Popover 只把版面間距鎖 md,控制項的**密度**跟觸發點那一區(`tokens/density/density.spec.md` 情境 1「浮層跟觸發點」);沒寫 `size` 的 children 是 sm(區域預設,同上),間距吃 md。

## A11y 預設

- Container 不加 ARIA role(透明 wrapper,不是 semantic group)
- Children 各自 a11y 標註(每個 Select/Input 自帶 aria-label);包在 Field 裡沒給的接欄位標籤,Field 的 `id` 只給第一個(`../Field/field.spec.md`「一個 Field 放一組控件」)
- Tab 鍵在 children 之間正常移動(no focus trap)
- Disabled 透過 children 各自 disabled prop(不從 Group 層級 cascade)

## 禁止事項(❌)

- ❌ 包 Field 進 FieldControlGroup(雙層 wrapper 無意義 + label/error 處理混亂)
- ❌ 不同 size 的 children 混用(視覺高度不一致)
- ❌ 一個 child 設 disabled / 一個設 readonly 等不同 mode(語意一體應一致)
- ❌ 開 Cell wrapper(多一層會讓 wrapper 變成接合選擇器的直接子元素而破圓角;子 control 自己的 `width` 控寬即可)
- ❌ Vertical 堆疊用 FieldControlGroup(用 FieldGroup;本元件僅 horizontal)
- ❌ **包 `<div>` / `<span>` wrapper 在 FieldControlGroup direct children 外**(2026-05-04 #2 真實 bug):
  CSS `[&>*]` 直接子選擇器命中 wrapper(無 border/radius)→ inner Field control 保留 left/right radii → **圓角破圖**。
  修法:Field control 必為 direct child;若需 className 給 inner Field control,透過 component prop forward
  (e.g. FilterValuePicker 的 `className` prop 直接 forward 給 inner Input/Select),不另開 wrapper div。
- ❌ 用 `className="w-[Xpx]"` / `w-48` 這類寬度類別給 Field 控件定寬:`cn()` 經 twMerge 會讓寫在後面的寬度類別蓋過外框的 `w-full`
  (2026-12-10 BL-381 M-25 更正:舊句寫「無法 override」不成立,PR #190 預覽實量 w-48 / w-56 / w-64 / w-72 都照 className 的寬),
  但那是繞過寬度軸 —— 固定寬一律用欄位自己的 `width={X}`(數字 = px;2026-11-15 起,`../Field/field-controls.spec.md`「寬度軸」:行內寬 + `max-w-full`,
  窄容器裡不超出,所有控件同一條路)。2026-11-15 前的範例寫 `!w-[Xpx]`(Tailwind important)硬蓋 —— 新程式不再這樣寫;例外:DataTable 篩選列的欄位 / 條件下拉刻意用 rem(`!w-[10rem]` / `!w-[7.5rem]`,跟著使用者字級縮放,`../DataTable/data-table-filter-group.tsx` 註解),
  `width` 數字只收 px,所以那兩格照舊。

## States

| State | 視覺 | z-index |
|--|--|--|
| default | 各 child 自身 border | 2 |
| hover(子)| 該 child border-hover | 3 |
| focus / focus-within(子)| 欄位 = 邊框轉主色(`../Field/field.spec.md`「Field state machine SSOT」);Button = 全域焦點框 | 4(同一格又被滑過仍是 4)|
| 自己的浮層開著(子,`data-field-open`)| 該 child 維持聚焦的框(規則住 `../Field/field.spec.md`「Field state machine SSOT」,這裡只管疊放)| 4(同一格又被滑過仍是 4)|
| disabled(子)| 該 child disabled style + **FCG-local override `border-[var(--border-opaque)]`**(K12,2026-05-04) | 0(被滑過也是 0)—— 只限成員本身帶原生 `[disabled]` 的;停用的 Select / NumberInput 改渲展示殼、不降,見下方「選擇器覆蓋範圍」|
| error(子)| 該 child border-error | 2(預設層;滑過升 3、聚焦 / 自己的浮層開著升 4,蓋過鄰接 border)|

**聚焦 / 開著壓過滑過(已定,2026-11-13)**:聚焦或自己的浮層開著的那一格 z-index 是 4,比滑過的 3 高一層 —— 那一格的框永遠四邊完整;滑鼠滑到它左邊或右邊的鄰居時,兩格共用的那條線仍是它的框色,不是鄰居滑過的灰。滑鼠點進去與鍵盤聚焦同一條規則。**來源**:AI 建議甲、user 2026-11-13 採納,原話「你問我的問題，照你建議」(當時成品頁唯一一題就是這題)。框是什麼顏色不歸本檔(一般欄位聚焦 / 開著 = `--primary`、驗證錯誤 = `--error`,住 `../Field/field.spec.md`「Field state machine SSOT」),本檔只管誰疊在上面。
- **為什麼**:相鄰兩格共用一條 1px 的線,那條線只畫得出一格的顏色。聚焦 / 開著 = 正在操作的那一格,滑過只是指標路過,所以前者在上 —— 與 `../Field/field.spec.md`「Field state machine SSOT」框色優先序裡「自己的浮層開著 = 聚焦 > 滑過」這一段同方向。那個優先序最前面的「錯誤」在疊放上**不另外抬高**(上表:驗證錯誤的成員在預設層,滑過、聚焦、開著時才跟別的成員一樣升)—— 聚焦那格旁邊是錯誤格時,兩格共用那條線畫的是聚焦那格的框色,錯誤格少一邊紅(2026-11-13 審查實量)。
- **來源**:AI 建議甲、user 2026-11-13 採納,原話「你問我的問題，照你建議」(當時成品頁唯一一題就是這題)。
- **世界級對照**(三家不一致;連結沿用 `../Field/field.spec.md` 同一題):Bootstrap input-group 只把聚焦的那一格抬高、滑過不抬([_input-group.scss#L49-L53](https://github.com/twbs/bootstrap/blob/9062790fdb2379593a2973416dc5a3bfb203e4e3/scss/forms/_input-group.scss#L49-L53));Polaris Connected 也只有聚焦那一格最高(`--pc-connected-focused: 30`,[Connected.module.css#L3-L5](https://github.com/Shopify/polaris-react-archive/blob/a8ceec19306b62a0c0a5033efc633232da59ff9e/polaris-react/src/components/Connected/Connected.module.css#L3-L5)、[#L32-L35](https://github.com/Shopify/polaris-react-archive/blob/a8ceec19306b62a0c0a5033efc633232da59ff9e/polaris-react/src/components/Connected/Connected.module.css#L32-L35);那一版成員之間用 `margin-left: var(--p-space-100)` 留間距、不共用一條線,[#L18-L20](https://github.com/Shopify/polaris-react-archive/blob/a8ceec19306b62a0c0a5033efc633232da59ff9e/polaris-react/src/components/Connected/Connected.module.css#L18-L20),所以只取它的層級順序,共用線的直接對照是 Bootstrap)—— 本規則與這兩家同向。Ant Design 併排元件把滑過、聚焦、按下放在同一層(`hoverEffects` 全部 `zIndex: 3`,[compact-item.ts#L30-L47](https://github.com/ant-design/ant-design/blob/5632e40fceabdbcdfef7e536158aaf404898c867/components/style/compact-item.ts#L30-L47))—— 本 DS 2026-11-13 前同它。DS 內近親:SegmentedControl 也是鍵盤聚焦那一格最高(`../SegmentedControl/segmented-control.tsx`:滑過 `z-[5]` < 選中 `z-10` < `focus-visible:z-20`)。
- **改前的現況(歷史,2026-11-13 前)**:滑過、聚焦、自己的浮層開著的 z-index 同是 3,同值時 DOM 順序較後的那一格在上 —— 某一格聚焦或開著時滑鼠滑到它**右邊**那一格,共用的那條線畫的是右邊那格滑過的灰(聚焦那格三邊藍、一邊灰);滑到左邊那一格不受影響。
- **按鈕成員也認焦點(AI 2026-11-13 的工程判斷,不在 user 那句話涵蓋的範圍)**:「聚焦」認的是焦點在不在那一格裡(`:focus-within`),不分看不看得到聚焦外觀 —— 所以按鈕成員被滑鼠點過、焦點還留在上面時也算聚焦(層級 4)。後果(2026-11-13 審查實量;按鈕在左、欄位在右,DS 範例與產品都沒有這種排法):這時滑鼠再滑到它右邊的欄位,兩格共用那條線畫的是按鈕的邊,不是欄位滑過的灰 —— 預設款按鈕:欄位上 / 右 / 下 `rgb(191,191,191)`、左 `rgb(217,217,217)`;主要款按鈕:左 `rgb(0,101,234)`;同一頁換回改前的疊放,那條線是 `rgb(191,191,191)`(欄位四邊同色)。按鈕在右的排法(story「搜尋與提交」)改前改後畫出來的相同。對照:Bootstrap input-group 的按鈕同樣認 `:focus`、不分看不看得到(`> .input-group-btn { … &:focus { z-index: 5; } }`,[_input-group.scss#L58-L65](https://github.com/twbs/bootstrap/blob/9062790fdb2379593a2973416dc5a3bfb203e4e3/scss/forms/_input-group.scss#L58-L65))。
- **實作註記**:「同一格又聚焦(或開著)又被滑過」另有兩條規則把它留在 4 —— 滑過、聚焦、開著三條單一狀態的規則權重相同,樣式表裡滑過那條排在聚焦那條後面,「聚焦又被滑過」不補會被蓋回 3(`field-control-group.tsx` 註解);「開著又被滑過」在現行樣式表順序下不補也是 4,那一條是不靠排序的保險。瀏覽器閘 `scripts/gates/browser/field-open-border-invariant.mjs` 併排欄位組那一段對兩組各量一遍(story「篩選列」期望色 `--primary`;夾具「欄位 / 欄位[驗證錯誤] / 欄位」期望色 `--error`),各列量的事:K1 / G2 量「四邊完整」(滑鼠在空白處,四邊中點的像素);K2–K5 / G3–G6 量「聚焦 / 開著壓過滑過」(中間那格鍵盤聚焦 / 滑鼠點開時滑鼠停在左、右鄰居上 → 共用那條線的像素 = 它的框色、中間那格 4 / 鄰居 3);K6 / G7 量「停在自己上面仍是 4」(K6 = 聚焦,靠第一條補的規則;G7 = 開著,守上表那一格)。停用的成員被滑過也留在 0:2026-11-18 前停用那條寫 `:has([disabled])`,與滑過那條權重相同、樣式表裡滑過排在後面,停用的 Input 被滑過是 3(拿 38649f5a 的建置實量:story「設計規格 › 狀態行為」停用那一組;那一組兩格都停用、框色同是 `--border-opaque`,兩格共用那條線改前改後同為 `rgb(217,217,217)`,畫面不變)。同日先補一條多帶 `:hover` 的,再把選擇器收窄成「成員本身停用」(下方「選擇器覆蓋範圍」)—— 收窄後的 `:has(:not(option)[disabled])` 權重比滑過那條高,靜止那條就留得住 0;多帶 `:hover` 那條改守「停用又聚焦又被滑過」(`field-control-group.tsx` 註解)。同一支閘的 S 段量 S1(滑過時 z-index 0)/ S2(滑過時它四邊中點的像素 = 靜止時);T 段量觸控上啟用的原生 Select 不被當成停用(T0 靜止 2、T1 聚焦 4、T2 聚焦又被滑過 4,T1 / T2 另量四邊中點的像素 = `--primary`)。哪些停用成員真的降到 0 見下方「選擇器覆蓋範圍」。

**共用的那條線只畫一次**,由疊在上面的那一格畫(誰在上面 = 上表的層級,同層時右邊那格在上;停用的那格沒有滑過樣式,被滑過也不算抬高):靜止時是右邊那格的左框,滑過、聚焦、開著的那格四邊都自己畫。驗證錯誤不另外抬高,它跟右邊鄰居共用的那條線畫的是鄰居的框色。每一格的底色與框色跟單獨的欄位相同(停用的框色例外,見下段):停用、唯讀的灰底都在。只有一邊有看得見的框時(旁邊是唯讀欄位、主要按鈕、按下的切換鈕、文字鈕),有框的那格畫滿四邊。**怎麼做**:淺色的底不透明,上面那格本來就蓋住下面那條;深色的框與底都是半透明,兩格各畫一條疊起來會比外框亮(2026-12-22 前實量:外框 85、接縫 138;灰階 0–255),所以深色把被蓋住那格的那 1px 整欄裁掉,寬度讀 `--seam-yield`(`../../tokens/color/semantic.css`,淺色沒有值、不裁)。不用 `--border-opaque` 的理由同 `../SegmentedControl/segmented-control.spec.md`「Item 連體手法」。

**Disabled border integrity canonical(K12,2026-05-04)**:全域 disabled = `border-transparent`(讓 standalone field 視覺輕量),但**FCG context 下,disabled child 強制 `border-[var(--border-opaque)]`** — 確保:(a) FCG 整體外圈 border 健在,(b) inner divider 健在(不會因兩相鄰 disabled cells 都 transparent 而消失)。bg-disabled 仍區分狀態,border 維護群組視覺整合性。對齊 [Bootstrap input-group](https://getbootstrap.com/docs/5.3/forms/input-group/) / [Ant Space.Compact](https://ant.design/components/space#spacecompact) disabled idiom。

實作(v7 — semantic token):
```tsx
[&>*[data-field-mode="disabled"]]:border-[var(--border-opaque)]
```
保留 global `bg-disabled`(neutral-2 灰底)— disabled state 視覺主要由 bg 承載。

**⚠️ 選擇器覆蓋範圍(2026-07-13 誠實標註 — code 現況,非 uniform)**:disabled state 的兩道視覺處理走**不同選擇器、覆蓋不同 child 類型**,並非對所有 disabled 子一致生效:
- **z-index 降 0**:`[&>*[disabled]]:z-0` + `[&>*:has(:not(option)[disabled])]:z-0`(各配一條多帶 `:hover` 的)— 認**成員本身停用**:成員自己帶原生 `[disabled]`,或成員裡的控制項帶原生 `[disabled]`。實際降到 0 的停用成員:Button(原生 `<button disabled>`)、Input(wrapper 內含 `<input disabled>`)。
  - **`<option disabled>` 不算**:成員裡放了原生 `<select>` 時,`<option disabled>` 說的是「這個選項不能選」,成員本身是啟用的(DS 的 Select 2026-12-22 起不分裝置都不渲原生 `<select>`,這條守的是產品自己放進來的原生控制項)。經過(2026-11-18 前選擇器寫 `:has([disabled])`,觸控上 21 個啟用的原生下拉被當成停用)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。瀏覽器閘 `scripts/gates/browser/field-open-border-invariant.mjs` 的 T 段守這件事。本 DS 沒有用到 `<optgroup>`。
- **border-opaque override**:`[&>*[data-field-mode="disabled"]]` — 認 **Field 家族 wrapper 的 `data-field-mode="disabled"`**。覆蓋所有 Field controls(Select / Input / Combobox / DatePicker…)。
- **覆蓋落差(已知)**:disabled **Select** 與 disabled **NumberInput** 停用時不渲原生控制項,改渲展示殼(Select 提早回傳 `ReadonlyDisplay`,`select.tsx` `resolvedMode !== 'edit'`;NumberInput 改渲 `<span>`,`number-input.tsx`「view / readonly / disabled 都顯示格式化值」),裡面沒有原生 `[disabled]` → 得 border-opaque 但**不降 z-0**;disabled **Button**(無 `data-field-mode`)→ 降 z-0 但**不得 border-opaque**。要讓兩道處理對所有 disabled 子一致覆蓋需統一兩選擇器(視覺行為改動 → 走設計拍板,非本文件範圍)。

**為什麼用 `--border-opaque` 而非 `--border`**:`--border`(neutral-5 = 15% alpha)會跟 cell bg compositing — 灰底上 composite 略深(物理對比結果)。**`--border-opaque`** semantic token(其 primitive 後盾為 `--color-neutral-5-opaque`,solid #D9D9D9)不分 bg 永遠同色,divider 在 white edit cell 跟 grey disabled cell 上視覺完全一致。

**Token 系統設計**:`--border-opaque` 在 `semantic.css` 新增(grep `--border-opaque:` 查定義行,不寫死行號避免漂移),語意「視覺等同 `--border` 但 alpha-immune」。對齊 [Ant Design `colorBorderSecondary`](https://ant.design/docs/react/customize-theme#seedtoken) solid idiom — Ant 用此 token 在 table 外框 + row divider(non-white bg 場景),跟 input alpha border 視覺層級分。

**為什麼不 override bg**:停用格要有底色才看得出狀態(原記「user 明確要求」,查無原話 —— 2026-12-22 改標 AI 推導,BL-269)。bg 灰底是 disabled state 的主要視覺載體,FCG context 不應抹除。

**整 row error**:目前 v1 不支援 row-level error(走 cell-level)。未來若需可走 outer border-error wrapper,但 v1 follow Ant 不做([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/space/index.en-US.md#L76-L82))。

## Loading / Empty / 驗證

- Loading:子 control 各自處理(Input loading state / Select loading)
- Empty:N/A(layout primitive,無資料概念)
- 驗證:子 control 自管(form library 透過 Field 處理)
- 「子必 direct child」規則**無 runtime 偵測**——違反(多包 wrapper div)時的症狀是圓角破圖(CSS `[&>*]` 命中 wrapper),見禁止事項 2026-05-04 #2;靠 review + Storybook 目視抓
- a11y 驗證:Storybook a11y addon panel 0 critical violation;Tab 順序 = children DOM 順序

## 邊界案例

- **子高度不一**:容器 `items-stretch`,但 field controls 自帶固定 `h-field-*`,不會被拉齊——混 size 即視覺高低差(故禁止,見禁止事項)
- **某子 disabled、某子 edit**:機制上可行(disabled 子降 z-0 + K12 border 維持 divider,實際覆蓋依 child 類型而異 — 見 K12「選擇器覆蓋範圍」note),但語意一體應一致(見禁止事項);**全組 disabled** 走 K12 canonical(見 States)
- **極窄容器**:無特化處理——`width={數字}` 的欄位單獨不超出容器,多個固定寬相加仍可能超出(至少留一格 `flex-1`);子自管 width 的對價,consumer 自行配置
- **單一 child**:radius 選擇器 `:first-child:not(:last-child)` 不命中,圓角完整保留(等同未包 group,但此時應直接用 Field)

## 世界級對照

| 框架 | 命名 | 機制 | sizing | 子 scope |
|--|--|--|--|--|
| **[Ant Space.Compact](https://ant.design/components/space#spacecompact)** | layout primitive | 負 margin 重疊 + z-index 3 | `size: small/middle/large` (group prop)| Button + 各 form control(限定 list)|
| **[Bootstrap input-group](https://getbootstrap.com/docs/5.3/forms/input-group/)** | CSS class | flexbox + first/last border-radius | group-level sizing,個別 children 不能設 | input/select/btn/text addon |
| **[Chakra Group](https://www.chakra-ui.com/docs/components/group)** | `attached` prop primitive | `attached`+`grow` props | per-child | Input + Addon/Element(InputGroup 已 deprecated v3)|
| **[Mantine `Button.Group`](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/apps/mantine.dev/src/pages/core/button.mdx#L129-L152)** | `Button.Group` + `Button.GroupSection` | 子按鈕直接相鄰接合(不可再包一層)| — | 只限 Button(非按鈕內容用 GroupSection)|

4 家都有接合 idiom,但 Mantine 只限按鈕 → 我們的實作對齊同時涵蓋 form control 的 Ant(Space.Compact 支援 Button / Input / Select / DatePicker …,[Space.Compact](https://ant.design/components/space#spacecompact))+ Bootstrap(input-group 收 input / custom select / button,[input-group](https://getbootstrap.com/docs/5.3/forms/input-group/))主軸([來源](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/apps/mantine.dev/src/pages/core/button.mdx#L129-L152))。

## 相關

- `../Field/field-group.spec.md` — FieldGroup(多 Field 垂直堆疊近親,gap 分離)的 home
- `../Button/button-group.tsx` — 命名 idiom 近親(`<X>Group`);但 ButtonGroup 是 **gap 分離**(`flex gap-2`),非 border-collapse 接合,兩者機制不同(無獨立 spec)
- `../Field/field-controls.spec.md` — children(Input / Select / DatePicker 等)共用 Field control 規則
- `../Checkbox/checkbox.spec.md` / `../RadioGroup/radio-group.spec.md` — semantic group 近親(1 question 多 options,非本元件 scope)

## 變更紀錄

- 2026-05-04 v1:Initial。基於 Ant compact-item.ts source verify 訂機制。Filter / Sort 對齊 Ant W-A 子自管 width([來源](https://github.com/ant-design/ant-design/blob/5632e40fceabdbcdfef7e536158aaf404898c867/components/style/compact-item.ts#L30-L58))。
- 2026-11-13:聚焦 / 自己的浮層開著的 z-index 由 3 改 4,滑過留在 3(AI 建議甲、user 同日採納;規則、原話與對照見「States」的「聚焦 / 開著壓過滑過」)。
