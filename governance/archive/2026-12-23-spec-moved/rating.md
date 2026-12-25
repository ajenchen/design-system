# rating.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Rating/rating.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 星與數值的縫為什麼是 4px:決定經過、各家量測(2026-09-27)

規則留在 `rating.spec.md`「Size」。

**星 ↔ 數值的縫三個尺寸都是 `gap-1` 4px —— Rating 內只有一種縫**:可以點的星與星之間是 4px(下方「Gap between stars」),唯讀精簡版的星與數值也是 4px;數值與括號內評論數之間是一個文字空格(3.4–4.2px),三者同一個節奏。2026-09-27 user 拍板:先問「唯獨星星與其後方的文字間距是怎麼來的有仔細研究過？我本來以為可能都是一個文字空格之類的間距」,重查後再問「我覺得星號與文字gap應該跟這個一樣都是4px吧？」,對「全部 4px」的建議回「照你建議」。之前的 sm / md / lg 8px 是直接套 Button(動作鈕)的 icon + label 表,理由不對(`rating.tsx` readOnly 分支註解同此)。

**世界級對照(2026-09-27 讀原始碼 + 實機量)**:沒有一家把星↔星與星↔數字都設 4px,但 4px 這個值有同款 —— 唯一有「一顆星 + 數值」精簡版的設計系統 Fluent 2 `RatingDisplay compact`:16px 星 + 12px 字 4px(= 本 DS 全部尺寸的值)、20px 星 + 14px 字 6px、28px 星 + 16px 字 8px,星與星之間 0px([useRatingDisplayStyles.styles.ts](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-rating/library/src/components/RatingDisplay/useRatingDisplayStyles.styles.ts) `marginLeft: spacingHorizontalXS / SNudge / S`,[spacings.ts](https://github.com/microsoft/fluentui/blob/master/packages/tokens/src/global/spacings.ts) 4 / 6 / 8px);Ant Design v4 是兩者同值的先例(星與星、星旁文字都 8px,[index.less](https://github.com/ant-design/ant-design/blob/4.x-stable/components/rate/style/index.less) `&-text { margin: 0 8px }`);「16px 圖示 + 數字」的資料列則寬一檔:GitHub 儲存庫頁「★ 20.3k」= 16px octicon + `mr-2` 8px + 14px 字、12px 字的 commit 數 4px(2026-09-27 headless 實量,腳本與截圖在 session scratch `im/W10`,未入 repo;Primer `$spacer-1` 4px / `$spacer-2` 8px,[layout.scss](https://github.com/primer/css/blob/main/src/support/variables/layout.scss))—— 那是圖示 + 計數的資料列,不是評分,本 DS 不跟。兩大應用商店的「4.3★」式評分角標是另一種構造:星比字小(12px 星配 14px 字、10px 星配 22px 字)、貼在數字**後面** 0–3px,像角標(2026-09-27 實量),本 DS 不採 —— 星維持 icon tier 16 / 20px。「一個空格」在本 DS 字級下是 3.4 / 3.8 / 4.2px,4px 約等於一個空格。

## 評分為什麼不吃欄位高、九家怎麼做、xs 退役經過與行框實量(2026-09-27 → 11-15)

規則留在 `rating.spec.md`「Size」。

**放進一段文字的行框裡**(表格格子、一般段落,不是 flex 列 / Field 槽):可以點的評分根元素靠行頂(`align-top`)—— 星列沒有字,照基線放時盒底坐在字的基線上,那一行底下多出字母下伸那一截(0.1.0-beta.168 實量:設計規格表格格子 sm 22.59 → 21.09、md 26.59 → 23、lg 26.59 → 24.59);flex 列與 Field 槽裡不起作用。唯讀精簡版有字,照字的基線放,不加。同 Avatar(`packages/design-system/src/components/Avatar/avatar.spec.md`「放進一行字裡」)。比一行字高的星列(md / lg 星 24 放進 21px 的行)要置中、不撐高那一行,由那一行的主人收:水平 DescriptionList 的值 → `packages/design-system/src/components/DescriptionList/description-list.spec.md`「標籤與值的對齊」;Field 槽與 flex 列本來就由列置中。星列寫著自己的標記 `data-rating-stars` 與星高 `--rating-star-size`(= 上表的星高),那一行的主人用它算收法;唯讀精簡版不帶。

- **現況**:可以點的評分根高 = 星 sm 20 / md 24 / lg 24;唯讀精簡版 21 / 21 / 24(星與行高較大者);都不等於 `--field-height-sm/md/lg` 28 / 32 / 36。
- **Rationale**:評分是「嵌在一列中的小控件」,跟裸 Switch(track 20 / 24)、裸 Checkbox(16 / 20)同一個模型 —— 元件本身只有內容高,列高由宿主供給(Field 控件槽 `min-h-field-* + items-center`、表格格子、列)。吃固定容器會把 Field 外的列撐高(2026-09-27 實量:商品卡裡 24 容器實佔 26px、caption 列 16 → 24),而容器對命中零幫助(命中盒 = 星)。Slider 不同:它的根就是拖曳的命中面,高度即命中區,故仍吃 `h-field-*`(`packages/design-system/src/components/Slider/slider.spec.md`「一種視覺,多種容器尺寸」:size「只控 root 容器外高」)。
- **世界級對照**(2026-09-27 讀原始碼):多數 hug 星、表單對齊交給表單列 —— MUI Rating 根 `inline-flex` 無高度、字級 24 / 18 / 30([Rating.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Rating/Rating.js));Ant Design Rate 根 `display: inline-block; fontSize: starSize; lineHeight: 1`,對齊由 Form.Item 的 `minHeight: controlHeight` + `alignItems: center` 負責([rate/style/index.ts](https://github.com/ant-design/ant-design/blob/master/components/rate/style/index.ts)、[form/style/index.ts](https://github.com/ant-design/ant-design/blob/master/components/form/style/index.ts));Fluent 2 Rating 根只有 `display: 'flex', flexWrap: 'wrap'`([useRatingStyles.styles.ts](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-rating/library/src/components/Rating/useRatingStyles.styles.ts)),星 12 / 16 / 20 / 28([useRatingItemStyles.styles.ts](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-rating/library/src/components/RatingItem/useRatingItemStyles.styles.ts));Mantine Rating 根 `display: flex; width: max-content`([Rating.module.css](https://github.com/mantinedev/mantine/blob/master/packages/%40mantine/core/src/components/Rating/Rating.module.css));Chakra v3 根 `display: "inline-flex"`([rating-group.ts](https://github.com/chakra-ui/chakra-ui/blob/main/packages/react/src/theme/recipes/rating-group.ts));PrimeReact `.p-rating { display: flex; align-items: center; }`([RatingBase.js](https://github.com/primefaces/primereact/blob/master/components/lib/rating/RatingBase.js))—— 都沒有高度。少數把容器綁到控件高:Element Plus `el-rate` 根 `height: 32px`(large 40 / small 24,[rate.scss](https://github.com/element-plus/element-plus/blob/6eceaa5e3ef606d7ae6fdeb6c26e146ccd3bc621/packages/theme-chalk/src/rate.scss#L7-L14))、Arco `.arco-rate-inner { min-height: @rate-min-height }` 且 `@rate-min-height: @size-default`(它的預設控件高;[index.less](https://github.com/arco-design/arco-design/blob/main/components/Rate/style/index.less)、[token.less](https://github.com/arco-design/arco-design/blob/main/components/Rate/style/token.less))—— 本 DS 不跟,列高由 Field 槽供給已是 Switch / Checkbox 的既有模型。

**xs 退役(2026-09-27)**:可以點的 xs(2026-04-21 `6d9d48f2` AI 加、無 user 原話、無出處;容器 24 / 星 20)與 sm 只差容器,容器拿掉後兩者相同;唯讀 xs(16 星 + 12px 字)是 2026-09-26 `1e0d4545` 做精簡版時 AI 自訂的配對,從沒給 user 看過,產品 0 處、只有 3 個 story 用。user 原話:「這個xs是你這一兩天生的吧？而且這個設計也沒經過我同意吧？如果上述兩個問題都為真，那就應該直接整個移掉吧？然後應該是整個rating xs都移掉吧？」—— 兩題皆真,整個移掉。閘 `scripts/tools/rating-field-size-invariant.mjs`(尺寸解析序、無容器 class;meta test `scripts/tests/tools/test-rating-field-size-invariant.mjs`)。2026-09-27 到 2026-11-15 之間,執行期傳 'xs' 仍會映到 sm 並 dev-warn(給 JS consumer 的相容墊片);2026-11-15 拿掉,0.x 不做向後相容(`packages/design-system/ds-canonical/references/props-naming.md`「相容政策」)。升版對照:`size="xs"` → `size="sm"`。

## 可以點的星從 icon tier 改對齊 Avatar(2026-04-21)

規則留在 `rating.spec.md`「Size」。

| Size | Rating star | Avatar inline | Icon tier | 使用者選到 |
|------|-------------|---------------|-----------|-----------|
| sm | **20px** ← Avatar | 20px | 16px | Avatar(更重視覺) |
| md | **24px** ← Avatar | 24px | 16px | Avatar |
| lg | **24px** ← Avatar | 24px | 20px | Avatar |

**為什麼對齊 Avatar 不對齊 icon tier**:可以點的每一顆星是 filled shape 的「主要資料視覺」(一顆星 = 一個資料點),與同為 filled 的 identity 元件(Avatar)同尺寸才能在 row 裡 visual weight 對齊;次要 affordance(Input startIcon / Button iconOnly)才走 icon tier(16/16/20)。(歷史:早期 16/16/20 對齊 icon tier,星星比並排 avatar「小一號」——AR48 修正。)世界級的星:Ant Design `starSize: token.controlHeight * 0.625` = 32 × 0.625 = 20px([rate/style/index.ts](https://github.com/ant-design/ant-design/blob/master/components/rate/style/index.ts));MUI medium `pxToRem(24)`、small 18、large 30([Rating.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Rating/Rating.js))—— 本 DS 的 20 / 24 落在同一區間。

## 放進 Field 的驗證、焦點與 Escape 實測(2026-09-30 / 10-01)

規則留在 `rating.spec.md`「Size」。

Rating 可直接塞進 `<Field>`(讓使用者能套 Field label / error / hint 共用機制)。驗證走 `useFormValidation`(`packages/design-system/src/components/Field/form-validation.spec.md`:blur + submit,不在初始 / 操作中即時報錯 —— error 由 `form.errors` 驅動,不是 `rating === 0` 立即判,那會讓初始未觸碰的欄位直接紅框);送出評分需要填的只有評分、唯一擋住送出的是沒給分 → 沒給分時送出鈕停用(該 spec「Submit Button 狀態」第三列「需要填的欄位只有一個」,優先於「新建」;2026-11-17 前是新建一律可按)。Rating 的「沒有值」是值域內的 0(rating.spec.md「邊界案例」),所以用 `soleRequiredField: { name: 'rating', emptyValue: 0 }` 指名。送出成功 → Toast「評分已送出」(該 spec「A11y 預設 › Submit 成功宣告」,user 2026-10-01 拍板 Toast),送出後同一欄切唯讀。完整可執行版(含送出鈕與 Toast)= 本元件展示「包在 Field 內」,結構同 `packages/design-system/src/components/Field/field.stories.tsx` CreateProjectForm:

列高由 Field 控件槽(`min-h-field-md` + `items-center`)供給,Rating 本身只有內容高,不需 consumer 額外調整 min-h。`aria-invalid` 與 `aria-errormessage`(有錯時指向 FieldError)透過 FieldContext 自動接在 `role="slider"` 上(`rating.tsx`;同 `packages/design-system/src/components/Field/form-validation.spec.md`「A11y 預設」),視覺錯誤提示由 FieldError 承擔。`getInputProps` 的 `name` 落在評分根節點上,而根節點可聚焦(`tabIndex=0`),所以送出驗證失敗時 useFormValidation 以 DOM `name` 找得到它並把焦點移過去(規則 8;2026-09-30 實測:滑鼠送出後焦點在評分、不畫鍵盤框,鍵盤送出後焦點在評分、畫框)—— Rating 屬於 `packages/design-system/src/components/Field/form-validation.spec.md`「可執行層」v1 邊界 (b)「找到帶該 name 的元素就 focus」那一類,不是例外。`getInputProps` 帶的 `onKeyDown`(規則 4 Escape)與元件自己的方向鍵並存 —— 元件的 handler 列在 `{...props}` 之後、先跑 consumer 的再跑自己的,不會被蓋掉(方向鍵 / Home / End 在 Field 內照常);Escape 在評分上同樣照規則 4 生效,也不是例外(2026-10-01 實測,淺深兩色相同:點第 3 顆後按 Escape → 回到 0 顆、不報錯、焦點留在評分,再按 Tab 離開 → 照規則 2 驗證、出現「請至少給 1 星」;先空送出出錯再點第 4 顆 → 錯誤當下消失、`aria-invalid` 拿掉,送出後唯讀「★ 4」底下不留錯誤)。`<Field mode="readonly">` 內的 Rating 自動變成唯讀精簡版;送出後就是這樣切換(展示「包在 Field 內」)。

## 評分半顆與唯讀呈現的八家對照(2026-09-26)

規則留在 `rating.spec.md`「整顆與精簡版 — 兩條規則」。

**世界級怎麼做**(2026-09-26 讀釘版原始碼,引文逐字):

| 系統(釘版) | 可以點的:半顆 | 可以點的:預設與小數 | 唯讀怎麼畫 | 一手出處 |
|---|---|---|---|---|
| **MUI Rating** v9.4.0 | 可自己打開(`precision`) | "`precision = 1,`"(`Rating.js#L387`);值先經 `roundValueToPrecision` 四捨五入(`#L28-L35`、`#L404`),預設下 4.7 → 5 | 同一個元件加 `readOnly`(`HalfRating.js#L8`) | [Rating.js](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Rating/Rating.js)、[HalfRating.js](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/docs/data/material/components/rating/HalfRating.js) |
| **Ant Design Rate** 6.6.5 | 可自己打開(`allowHalf`) | "allowHalf \| Whether to allow semi selection \| boolean \| false"(`index.en-US.md#L37`);rc-rate "`allowHalf = false,`"(`Rate.tsx#L52`) | 同一個元件加 `disabled`:"disabled \| If read only, unable to interact"(`index.en-US.md#L41`) | [index.en-US.md](https://github.com/ant-design/ant-design/blob/4a39f54842eade4e565ab336ef6097cd7e723cdd/components/rate/index.en-US.md)、[Rate.tsx](https://github.com/react-component/rate/blob/87c72e7781fa0e3060d3575e7fd5910f26696e3a/src/Rate.tsx) |
| **Chakra UI RatingGroup** 3.37.0(Zag `@zag-js/rating-group`) | 可自己打開(`allowHalf`) | 關掉 `allowHalf` 時把值 "`Math.round`"(`rating-group.machine.ts#L197-L199`,由 `#L43-L45` 監看 `allowHalf` 觸發) | — | [rating-group.machine.ts](https://github.com/chakra-ui/zag/blob/30923243faced9118822f190d3027a23ff0b3010/packages/machines/rating-group/src/rating-group.machine.ts) |
| **Fluent 2**(`@fluentui/react-rating` 9.4.5) | `Rating` 可自己打開(`step: 0.5 \| 1`) | "Sets the precision to allow half-filled shapes in Rating / @default 1"(`Rating.types.ts#L49-L53`) | **另一個元件** `RatingDisplay`:"Displays read only `RatingItem`s and value and count labels"(`Spec.md#L28`);`compact` "Renders a single filled star, with the value written next to it."(`RatingDisplay.types.ts#L20-L24`);`count` "This will be formatted with a thousands separator (if applicable) and displayed next to the value."(`#L25-L29`);最佳做法 "Always display the value of the `RatingDisplay`."(`RatingDisplayBestPractices.md#L5`) | [Rating.types.ts](https://github.com/microsoft/fluentui/blob/a51547435d0a5c4a0fb15c2996c3d3efea5b49dd/packages/react-components/react-rating/library/src/components/Rating/Rating.types.ts)、[RatingDisplay.types.ts](https://github.com/microsoft/fluentui/blob/a51547435d0a5c4a0fb15c2996c3d3efea5b49dd/packages/react-components/react-rating/library/src/components/RatingDisplay/RatingDisplay.types.ts)、[Spec.md](https://github.com/microsoft/fluentui/blob/a51547435d0a5c4a0fb15c2996c3d3efea5b49dd/packages/react-components/react-rating/library/docs/Spec.md)、[RatingDisplayBestPractices.md](https://github.com/microsoft/fluentui/blob/a51547435d0a5c4a0fb15c2996c3d3efea5b49dd/packages/react-components/react-rating/stories/src/RatingDisplay/RatingDisplayBestPractices.md) |
| **SAP Fiori**(OpenUI5 `sap.m.RatingIndicator` 1.152.0) | 不能 | "Half-values can't be selected by the user."(`RatingIndicator.js#L40`) | 半顆只用來顯示平均分(同一句) | [RatingIndicator.js](https://github.com/SAP/openui5/blob/86316a9a26813b06733a6eb8127c40b4c2630bdc/src/sap.m/src/sap/m/RatingIndicator.js) |
| **UI5 Web Components** 2.27.2 | 不能 | 點下去 "`this.value = parseInt(targetValue);`"(`RatingIndicator.ts#L273`) | 顯示自動取到半顆 "1.3 - 1.7 -> 1.5"(`#L100`) | [RatingIndicator.ts](https://github.com/SAP/ui5-webcomponents/blob/5529f5dc2aa697c9152ca73f5b0c0211bd0b557e/packages/main/src/RatingIndicator.ts) |
| **Adobe Spectrum CSS Rating** | 不能(整份沒有半顆) | "`updateArgs({ value: idx + 1, isFocused: true });`"(`stories/template.js#L71-L75`) | — | [template.js](https://github.com/adobe/spectrum-css/blob/1fd551681a120b750e9df5eb17401369d233d984/components/rating/stories/template.js) |
| **Apple HIG** rating indicators | — | — | "A rating indicator doesn't display partial symbols; it rounds the value to display complete symbols only."(範圍:只有 macOS,原文 "Not supported in iOS, iPadOS, tvOS, visionOS, or watchOS.") | [rating-indicators](https://developer.apple.com/design/human-interface-guidelines/rating-indicators) |

**對照結論**:
- 規則一:可以點的只有整顆 = 上表「半顆:不能」那三列的做法;上表「可自己打開」的四列預設也是整顆,半顆要自己打開 —— 本 DS 不提供這個開關。非整數值四捨五入到整顆 = MUI 預設 `precision = 1` 的 `roundValueToPrecision`(https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Rating/Rating.js#L387);Apple macOS 顯示也只畫整顆、四捨五入(「doesn't display partial symbols; it rounds the value to display complete symbols only」,[rating-indicators](https://developer.apple.com/design/human-interface-guidelines/rating-indicators))。
- 規則二:唯讀精簡版 = Fluent `RatingDisplay` 的 `compact` + `count`([RatingDisplay.types.ts#L21-L29](https://github.com/microsoft/fluentui/blob/a51547435d0a5c4a0fb15c2996c3d3efea5b49dd/packages/react-components/react-rating/library/src/components/RatingDisplay/RatingDisplay.types.ts#L21-L29);Fluent 另拆一個元件;本 DS 不拆,用 `readOnly` 分開「能不能點」)。**但 Fluent 的 `compact` 是選項(預設 false),MUI / Ant 的唯讀是同一個元件加 `readOnly` / `disabled`**(Ant「disabled \| If read only, unable to interact」,[index.en-US.md#L41](https://github.com/ant-design/ant-design/blob/4a39f54842eade4e565ab336ef6097cd7e723cdd/components/rate/index.en-US.md#L41)) —— 把精簡版定為唯讀的**唯一**呈現是 user 的決定,不是世界級共識,照實記錄。

## 命中區與縫的契約推導、三家對照、實測表與量測教訓(2026-09-24 → 09-30)

規則留在 `rating.spec.md`「命中區 = 每顆星自己的盒,零外擴;縫裡點下去 = 確認正在預覽的值」。

跨元件契約(`packages/design-system/ds-canonical/references/hit-area-canonical.md`)要禁的是「在元素之外長出一圈吃指標的東西」。
**本元件沒有這種東西**:每顆星的命中目標就是包住 icon 的那個 `<span>`(`rating.tsx` `StarIcon`),
它的盒**等於 icon 自己的盒**(sm 20×20、md / lg 24×24)。沒有 `-inset`、沒有透明 border、沒有 `hitSlop`。

**星形 glyph 比盒小是對的,不是漏洞。** 契約明文:「圖示與文字是裝在裡面的**內容**,內容可以比命中區小,不得比它大」。
星形是凹多邊形,若把命中改成貼著 glyph 的輪廓,星角之間的凹口會變成點不到的死區 ——
那正好踩到契約要防的**另一邊**(看得到卻點不到)。

**縫(2026-09-26 AI 建議「縫裡點下去 = 確認正在預覽的值」,列在「其餘建議」裡、user 未另提 → 照建議做;AI 判讀,見待辦總帳「09-26 第三輪回覆」)**:
星與星之間的 4px(`gap-1`)不屬於任何一顆星(元件只有內容高,沒有上下留白;2026-09-27 起)。
- 指標從某顆星移進這些地方時,那顆星的預覽**照舊亮著**;只有指標離開整個元件才收掉預覽(`onMouseLeave` 掛在容器)。
- **預覽亮著時在這裡點下去 = 確認正在預覽的值**(由容器的 `onClick` 處理;點在星上時由星自己處理,不會重複送出)。預覽亮著時容器也是手形游標,與星同一個游標。
- 沒有預覽時(指標從元件外直接落進縫、還沒碰到任何一顆星)點下去,值不變。
- 每顆星的盒沒有因此變大:這是容器「確認目前預覽」,不是某顆星外擴;縫屬於 Rating 自己的容器,底下沒有別的可點目標可搶(AI 推導的讀法,對應契約的外擴限制)。
- 來源:待辦總帳 N50「可點的元件:滑過讓它有變化的位置點下去要觸發」(user「1. 我同意」)+ 評分條「星星縫裡點下去 = 確認預覽值」(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`「09-26 user 逐題回覆」N50 列與「09-26 第三輪回覆」評分條)。

**世界級同款**(2026-09-26 讀釘版原始碼):

| 來源 | 命中載體 | 點下去寫入什麼 |
|---|---|---|
| **Material MUI** `Rating.js#L127`(`RatingLabel = styled('label'`)([Rating.js](https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Rating/Rating.js)) | 覆蓋整顆 icon 的 `<label>`;預覽依**整排**的橫向位置換算(`#L424-L441`:`percent = (event.clientX - left) / containerWidth`,`left` / `containerWidth` 取自 root 的 `getBoundingClientRect()`) | **正在預覽的值**:`#L478-L482` "`// Give mouse priority over keyboard`" … "`newValue = hover;`" |
| **Ant Design Rate**(`rc-rate`)`Star.tsx#L82-L85`([Star.tsx](https://github.com/react-component/rate/blob/87c72e7781fa0e3060d3575e7fd5910f26696e3a/src/Star.tsx))、`Rate.tsx#L159-L160`([Rate.tsx](https://github.com/react-component/rate/blob/87c72e7781fa0e3060d3575e7fd5910f26696e3a/src/Rate.tsx)) | 每顆星自己的 `<div onClick onMouseMove>` | 被點的那顆星依點擊位置算出的值(`getStarValue(index, pageX)`) |
| **React Aria** `useRangeCalendar.ts#L23-L33`、`#L80-L86`([useRangeCalendar.ts](https://github.com/adobe/react-spectrum/blob/4dd44e0f400636a87a9ad4390903e78c5ae6113c/packages/react-aria/src/calendar/useRangeCalendar.ts)) —— **日期區間,不是評分**,列為同屬「預覽類元件」的近親 | 每一天的按鈕 | 在月曆內、但不在任何日期按鈕上放開指標(`!target.closest('button, [role="button"]')`)→ 預設 `select`:"select the currently hovered range of dates."(整段範圍原文:"Controls the behavior when a pointer is released outside the calendar or a blur occurs mid selection") |

「縫裡點下去確認預覽值」在評分元件上沒有一家一模一樣的做法:MUI 靠整排換算(`roundValueToPrecision(max * percent + precision / 2, precision)`,https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Rating/Rating.js#L440)讓星與星之間不存在「不屬於任何一顆」的位置、點下去寫入預覽值;
本 DS 保留每顆星自己的盒(契約),改由容器在縫裡確認預覽 —— 對使用者的結果與 MUI 相同:**預覽亮著的地方點下去都有反應**。

**實測**(真 `page.mouse` + `elementFromPoint`):

| 量的東西 | 結果 |
|---|---|
| 整星命中盒 vs icon 盒(2026-09-24,設計規格--元件檢閱器 md) | `24×24` vs `24×24` —— **完全重合,零外擴**(同次量的半顆區已隨半顆設定移除而作廢) |
| 從第 3 顆星中心移進 3 與 4 之間的縫,點下去(2026-09-30 重量於展示--包在 Field 內 md:星 24、縫 4,與原量的 lg 同幾何;淺深兩色結果相同。原量 2026-09-26 於已移除的「送出評分流程」,2026-09-27 容器改內容高後重量,結果同) | 縫的擁有者 = 容器(`role="slider"`),游標 `pointer`,值 0 → **3** |
| 對照:從元件外直接落進 3 與 4 之間的縫(沒碰到任何星),點下去(同上重量) | 游標 `auto`,值維持 **0** —— 證明沒有預覽時縫不收點擊 |
| 對照:直接點第 4 顆星(同上重量) | 值 → **4** —— 證明這支量具量得到點擊改值 |

⚠️ 量測教訓:第一版測試沒有先把指標移出元件,殘留的 `hoverValue` 改變了畫面與點擊結果,量到的是上一次互動的殘影。
**量 hover 驅動的元件前必須先讓它回到靜止態**(移出元件觸發 root 的 `onMouseLeave`)—— 縫裡點下去的結果取決於有沒有預覽亮著,這條更要守。
