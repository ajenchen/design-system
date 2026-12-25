# button.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Button/button.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## tertiary 滑過轉藍為什麼保留(2026-09-27 補寫理由)

規則留在 `button.spec.md`「Variant — 視覺強調等級」。

**tertiary 滑過轉藍(字與框 `--primary-hover`,`button.tsx` tertiary 分支)為什麼保留**(2026-09-27 補寫理由;待辦總帳 A4,2026-09-25 R17 篩為保留,**AI 推導、未逐題經 user 拍板**):同類控件 Chip / SegmentedControl / Field 滑過走中性 `--border-hover`,tertiary 卻走主色 —— 因為它是**動作鈕**,不是選項容器或輸入欄位。世界級對照:Ant Design 的預設按鈕(`type="default"`,對應本元件 tertiary)滑過就是字與框轉 `colorPrimaryHover`(一手:[`components/button/style/token.ts`](https://github.com/ant-design/ant-design/blob/master/components/button/style/token.ts) `defaultHoverColor: token.colorPrimaryHover` / `defaultHoverBorderColor: token.colorPrimaryHover`,2026-09-27 讀 master);本 DS 的 `secondary` 也是字與框轉 `primary-hover`(下方「狀態疊加」表),tertiary 與它同一條「輪廓鈕滑過轉主色」語言,改成中性反而讓兩個輪廓鈕分家。Chip / SegmentedControl 只有**選中態**滑過才轉藍(`chip.tsx` `data-[state=on]:hover:text-primary-hover`),那是「選中 × 滑過」規則,與未選中動作鈕的滑過不同題。

## secondary 與 tertiary 的世界級對照更正(2026-09-18)

規則留在 `button.spec.md`「Variant — 視覺強調等級」。

—— **透明底 + 主色框 + 主色字**(本元件實作:`bg-surface text-primary border-primary`,`button.tsx`)。
  <details><summary>為什麼不是 Material Tonal / Polaris Default / Carbon Secondary(2026-09-18 更正)</summary>([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/_md-comp-filled-tonal-button.scss)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/button/_button.scss#L143-L151))

  這三個對照是錯的,**已更正的只有這行文字,視覺與程式一行未動**:
  - Material `Filled Tonal` 是**填色**鈕:它的 token 清單只有 `container-color`(底色)**沒有任何 outline token** (<https://github.com/material-components/material-web/blob/main/tokens/_md-comp-filled-tonal-button.scss>), 而本元件是透明底 + 有框,兩者剛好相反。
  - Carbon `Secondary` 也是填色:`@include button-theme($button-secondary, transparent, $text-on-color, …)` —— 底色實心、邊框透明; 真正對得上的是 Carbon `Tertiary`:`@include button-theme(transparent, $button-tertiary, $button-tertiary, …)` —— **透明底、框與字同一顆主色**,逐項與本元件相同 (<https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/button/_button.scss>)。
  - Ant 的對應是 `ghost`:底 `token.ghostBg`(透明)、字 `token.colorPrimary`;Ant 的 `default` 才是中性框中性字 (`token.defaultColor` / `token.defaultBorderColor` / `token.defaultBg`, <https://github.com/ant-design/ant-design/blob/master/components/button/style/variant.ts>)—— 中性那組是本元件的 `tertiary`,不是 `secondary`。
  - Bootstrap `button-outline-variant` 把 `--bs-btn-color` 與 `--bs-btn-border-color` 都設成同一個變體色(mixin 參數 `$color`)、底維持透明 (<https://github.com/twbs/bootstrap/blob/main/scss/mixins/_buttons.scss>),是最直白的同款。

  **`tertiary` 對的是 Polaris `secondary`,不是 Polaris `tertiary`**:Polaris 的 tertiary 沒有框也沒有底(`.variantTertiary` 不設 box-shadow,沿用 `.Button` 的 `--pc-button-box-shadow: transparent`、`--pc-button-bg: transparent`),本元件 tertiary 是中性框中性字;Polaris 有框的中性鈕是 `secondary`(`--p-shadow-button` + `--p-color-bg-fill`)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L145-L152))。
  </details>

## 連結三種樣子的出處經過

規則留在 `button.spec.md`「連結的三種樣子(按鈕型 / 句中 / 獨立文字)」。

**依擺的位置選樣子,依點了做什麼選元素**(2026-12-11,BL-432)。出處:② 句中連結來自 2026-12-10 BL-411 擴選提示列,user 原話「提示改成灰底加句中連結，然後提示要有前綴 info icon」;三種的分法來自 user 2026-12-11 ——「所以意思是連結型按鈕會分兩種，一種跟按鈕尺寸長得一樣另一種跟純文字連結幾乎長得一樣只差在不會有底線」「此外也會有純文字連結」,同日更早問的「但是點擊不是另開新頁且hover不得出現底線之類的？」;「底線看位置、元素看功能」是協調者據此提的修正版(AI 建議,user 的分法原本隱含「動作無底線、換頁有底線」,與句中一律底線衝突),user 同日採納:「確保符合我們一致的設計語言且不違背世界級的設計就照你建議確保SSOT確保沒有漂移」。

## ② ③ 共同部分的實測與寫法細節

規則留在 `button.spec.md`「連結的三種樣子(按鈕型 / 句中 / 獨立文字)」。

**② ③ 共同的部分**(`button.tsx` 的 `TEXT_LINK_CLASSES`,② 再加底線;底、框、字色與滑過 / 按住 / 停用的顏色同 `link`,三種共用 `LINK_TONE` 一處):沒有盒子,所以不收 `size` / `startIcon` / `endIcon` / `badge` / `overlayBadge` / `iconOnly` / `dismiss` / `loading` / `pressed` / `width`(傳了會被忽略,開發期 `console.warn` 列出是哪幾個)。不加 `asChild` 時 DOM 是原生 `<button type="button">`:Tab 停得到、Enter / 空白觸發、`disabled` + `disabledReason` 照常;焦點框往內畫(`focus-visible:focus-ring-inset`:句中的字上下貼著行的邊,單行標題會把往外的框裁掉,屬 `ds-canonical/references/focus-canonical.md`「框怎麼畫」的「被裁切／貼鄰居」;③ 用同一個框,兩者只差底線)。原生 `<button>` 寫 `display: inline` 時瀏覽器仍以 inline-block 排(2026-12-11 Chromium 實測 computed display = `inline-block`):同基線、不撐高,但連結那段字不會在中間換行,放不下時整段移到下一行 —— 連結字要短。命中區 = 字的盒,滑過換字色,合 `ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 1 條。**任何容器都是字的盒**(`w-fit text-start`):放進會撐開子項的容器(`flex flex-col` 沒寫 `items-start`、`grid`)時,原生 `<button>` 會被撐滿整列、瀏覽器預設的置中讓字離開內文的左緣(2026-12-11 核對實量:480px 容器裡差 212px),所以盒寬固定為字寬、字從左緣起排;兩面對照在 `scripts/gates/browser/button-variant-invariant.mjs --browser`(三種容器裡字左緣與內文、盒寬與字寬各差 ≤ 1px)。

## 連結底線的依據

規則留在 `button.spec.md`「連結的三種樣子(按鈕型 / 句中 / 獨立文字)」。

**底線**:② 平常就有底線(`underline`,寫法同 FileItem 錯誤說明裡的「查看紀錄」,`packages/design-system/src/components/FileItem/file-item.spec.md`「Description ReactNode 可含 clickable 元素」);滑過只換色、底線不增不減(同 `tokens/color/color.spec.md`「連結 hover = 換色」)。① 與 ③ 不在句子裡,不加。依據:句中連結若只靠顏色跟前後文區分,W3C F73 判為不合格 1.4.1,原文「Link underlines or some other non-color visual distinction are required」(範圍:對看得到顏色的人可辨認時;https://www.w3.org/WAI/WCAG22/Techniques/failures/F73);G183 只在連結「only distinguished from the surrounding static text through the use of a different color」時才放行,條件是連結字對周圍文字至少 3:1(https://www.w3.org/WAI/WCAG22/Techniques/general/G183),而 2026-12-11 實測 `text-primary` 對周圍文字只有 2.92:1。底線只看位置,不拿來分站內站外(見下方「世界級對照」)。這條是 AI 推導(2026-12-11 協調者依上述量測判定,BL-411),不是 user 拍板。

## 連結擺錯位置的開發提醒(接上經過與量法)

規則留在 `button.spec.md`「連結的三種樣子(按鈕型 / 句中 / 獨立文字)」。

**擺錯位置時的開發提醒**(四種都算「寫錯」,不可認領 —— 分類是 AI 推導,經 user「就照你建議」採納;(d) 是 AI 決定,2026-12-11 依 BL-432【剩餘】(4)「並決定按鈕型連結放進句子要不要提醒改 ②」補上):(a) 按鈕型連結單獨放在內容裡 —— 同一行沒有其他按鈕、也沒有字,且字左緣比同容器上一個區塊的字左緣多縮的量 = 它自己的左留白(容差 1px;靠右擺的量右緣;整寬或置中的不報)→ 提醒改用 ③;(b) ③ 放進句子 —— 同一行前後有非空白文字 → 提醒改用 ②;(c) ② 自己一行 —— 同一行前後沒有文字 → 提醒改用 ③;(d) 按鈕型連結放進句子 —— 同一行前後有非空白文字 → 提醒改用 ②(句子裡的連結一律 ②,上面三列表「句子裡、前後有字」那一列不分樣子;同一行有字時判 (d)、不判 (a))。「同一行」= 跟連結在同一個行內排版:flex / grid 的子項不算(區塊標題列右側的「查看全部」不算放進句子)。四個代號、類別與說明只住 DS 開發提醒出口的登記表(`lib/dev-warnings.ts` 的 `DS_DEV_WARNINGS`:`button/link-button-alone-in-content`、`button/standalone-link-in-sentence`、`button/inline-link-on-own-line`、`button/link-button-in-sentence`),`link-placement.ts` 的 `LinkPlacementCode` 從登記表推出、不另寫一份。判斷式是純函式 `link-placement.ts` 的 `judgeLinkPlacement`(判定表與兩面對照組:`scripts/gates/browser/button-variant-invariant.mjs` R6);量在 `link-placement-measure.ts`:只在開發模式(`process.env.NODE_ENV !== 'production'`,正式建置整段連同 import 被刪)、瀏覽器端、掛載後量一次;只讀 —— 字與盒的位置(`getBoundingClientRect`、`Range`),以及判斷「是不是行內的一段、是不是絕對定位、左右方向、內距與最小寬」要讀的計算樣式(`getComputedStyle`)—— 不寫任何樣式,只為提醒、不拿來改排版。**現況**:已接上(2026-12-11)—— Button 掛載後量一次,擺錯就經唯一出口 `dsDevWarn` 印出;開發模式建置的兩面對照是 `scripts/gates/browser/button-variant-invariant.mjs` R9(`--browser`:審核意見下方的按鈕型連結要報、改成 ③ 不報、跟按鈕排一組不報、句中 ③ 要報、自己一行的 ② 要報、句中按鈕型連結要報;正式建置同一份夾具 0 則、打包裡沒有提醒字句)。

## 連結樣子的世界級對照(完整引文)

規則留在 `button.spec.md`「連結的三種樣子(按鈕型 / 句中 / 獨立文字)」。

**世界級對照**:連結的樣子看位置 —— Carbon 把連結分成 Standalone「Used on their own or directly following content and do not use underlines.」與 Inline「Used within a sentence or paragraph and is styled with an underline.」(https://carbondesignsystem.com/components/link/usage/ ,2026-12-11 讀;範圍:Carbon 的獨立連結「only have an underline in the hover state, focus state, and active state.」—— 本 DS 的 ③ 滑過不出底線,照 DS 自己的「連結 hover = 換色」與本段開頭的 user 原話,M23);Atlassian 預設有底線「The default link appearance has an underline and color, making it distinguishable from regular text」,動作與導覽分元素「Links are for navigation and URL changes, while buttons are for on-page actions such as form submissions or opening modals.」(https://atlassian.design/components/link/usage ,2026-12-11 讀;範圍:這句講的是元素選擇,本 DS 的動作一律是原生 button、只借連結的外觀);GOV.UK 預設底線「Links are blue and underlined by default.」,拿掉底線只在「Only do this if the context tells the user that the text is a link, even without the underline.」(https://design-system.service.gov.uk/styles/links/ ,2026-12-11 讀;範圍:只在情境本身讓人看得出那段字是連結時 —— ③ 自己一行、緊跟在內容後面算不算,是 AI 依 Carbon Standalone「Used on their own or directly following content」的定義判定為算);Primer Link 的 `inline`「Set to true for links adjacent to text, underlining them for clear visibility and improved accessibility.」(https://primer.style/product/components/link/ ;原始碼 https://github.com/primer/react/blob/main/packages/react/src/Link/Link.tsx#L23-L28,2026-12-10 讀 main)。沒有網址的連結用 `<button>`、放進文字裡 —— MUI 文件「If a link doesn't have a meaningful href, it should be rendered using a `<button>` element」(https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/links/links.md#L46);Polaris Link 沒傳 `url` 時渲染 `<button type="button">`(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L58-L82),放在 Banner 文字裡自動改單色(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L50)。**命名**:`inline` 同 Carbon Link 的 `inline`「Specify whether you want the inline version of this control」(https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Link/Link.tsx#L44-L47)與 Primer Link 的 `inline`(同上);`standalone` 同 Carbon usage 的 Standalone(同上)與 React Spectrum S2 Link 的 `isStandalone`「Whether the link is on its own vs inside a longer string of text.」(https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Link.tsx ,2026-12-11 讀 main;本 DS 的布林參數不加 `is`,同 `inline` / `iconOnly` / `loading`)。用 prop 不另開元件(M18 Sub-rule M21 第 1 題:Button 加 prop 就做得到同一個 DOM)。

## 下拉箭頭的尺寸(算法與舊值)

規則留在 `button.spec.md`「Icon」。

**下拉箭頭的尺寸**(user 2026-11-28「箭頭尺寸那題確認過可以符合我們ds一致的設計語言且不違背世界級的設計就照你建議」,核准 C;BL-043):箭頭盒 xs / sm / md **10px**、lg **12px**(主圖示 16 / 20 不變,箭頭 ÷ 主圖示 0.625 / 0.6,在研究查證的比例範圍 0.42–0.625 內;研究原文與逐家出處同上列);**線粗 = 旁邊主圖示的實畫線粗**,不隨箭頭盒變細:xs / sm / md 1.17px、lg 1.46px(= 主圖示的線粗 1.75 / 24 × 主圖示 16 / 20 —— 主圖示經 `styles/base.css` `.lucide[stroke-width='2']` 從 Lucide 原廠 2 調細成 1.75、等比縮放;箭頭用 Lucide `absoluteStrokeWidth` 鎖同一個像素值)。出處:user 2026-12-06「箭頭跟旁邊主圖示同粗就沒問題」(定案乙,BL-270;0.1.0-beta.154–160 是 1.33 / 1.67px,當時拿原廠 2 算、漏了 base.css 調細,箭頭比主圖示略粗);顏色跟字同色(不調淡 —— item-anatomy.spec.md「Icon 色彩原則」的 `fg-muted` 只管選單列與欄位)。主圖示、字、內距、間距不動。常數 `tokens/uiSize/icon-size.ts` `DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`;Chip(固定 sm → 10)與 TabsTrigger(endIcon 是箭頭時)同一套。

## icon-only 的零內距與角標(2026-04-25 重訂)

規則留在 `button.spec.md`「iconOnly 的邊界」。

**Idiom**(2026-04-25 重訂為「正方形、零內距」:寬由 `h-field-X` 推出、icon 置中,不靠內距撐出尺寸,跟同尺寸文字鈕同高)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L276-L279)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L310-L313)):

完整 rationale(包含 2026-04-25 從 padding-formula 派切換的 bug origin)+ 4 家世界級對照 → **SSOT 在 `tokens/uiSize/uiSize.spec.md`「Icon-only 元件的 padding canonical」節**。`button.spec.md` 不重複,只 pointer。

**icon-only 按鈕內建自動 tooltip：** 當 `iconOnly` 為 true(或任何畫面上沒有字、帶 `aria-label` 的按鈕)且非 `asChild` 時，Button 自動以 `aria-label` 的值渲染 tooltip（`asChild` 因 Radix Slot 單 child 限制不包 Tooltip，consumer 需自包）。開發者不需要額外包 `<Tooltip>`——tooltip 是元件保證的行為，不是開發者「記得要加」的外部組合。

`aria-label` 是給螢幕閱讀器的，tooltip 是給所有人看的，兩者語意相同，由同一個值驅動。

需要附加元素時有兩種明確 pattern：

**只有圖示、會開選單**——只放圖示:`iconOnly` + `aria-label`,**不畫下拉箭頭**(2026-11-28 起,核准出處與 user 原話見上方 `endIcon` 列)。會開選單由觸發點的 `aria-haspopup` / `aria-expanded` 告訴讀屏;滑過自動 tooltip 顯示名稱。傳了 `endIcon` 卻沒有字 → dev 警告。

**icon + overlay 角標**——**只適用 `iconOnly` Button**。canonical 走 `<Button iconOnly overlayBadge={<Badge .../>} />` prop,內部把 badge 相對於 icon 視覺重心定位(不是 button chrome padding)。**禁止** consumer 手刻 `<div relative><Button/><Badge absolute/></div>`——padding 差距會讓 badge 飄到 chrome 角,離 icon 太遠失去語義連結。

**有 label 的 Button 禁止用 overlay Badge**——label 撐寬後 badge 會跑到按鈕右邊緣,跟 icon 語義脫鉤。若需傳達「這個 action 有 N 個待辦」用 **inline badge**(`<Button badge={<Badge/>}>...</Button>`,badge 跟 label 並列在右),或改 `iconOnly` 後走 overlay。完整規則見 `badge.spec.md`「Overlay 適用元件 canonical」節(明示 overlay 只疊在 iconOnly Button / Avatar / 純 Icon 三類「單一視覺重心」anchor)。

## 停用時焦點留在原處、停用說明原因

規則留在 `button.spec.md`「disabled」。

- 防止表單重複送出、避免使用者因延遲而重複點擊
- `disabled` 本身**不代表**正在載入；若需傳達載入中，應同時設定 `loading`。**握著焦點的那一刻被停用 → 不轉原生 `disabled`**(2026-10-01;確認頁 F9 ②『按鈕忙碌 / 被停用時焦點留在原處』;user 2026-10-21 回「照你建議，但是這裡我看不懂你在講什麼，但你之前丟給我的deploy preview，我認為看起來沒有大礙」):改 `aria-disabled` + `data-disabled-focusable`、擋掉觸發、長相與原生停用相同,焦點留在原鈕,焦點離開後才回原生 disabled(Tab 序與今天相同)。規則、根因(HTML focus fixup)、七家出處與機制住 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」,`button.spec.md`只放指標
- **停用但說明原因**(`disabledReason`,配 `disabled`;2026-12-04,BL-185):不轉原生 `disabled`,改 `aria-disabled` + 擋掉觸發,Tab 停得到;滑過或聚焦出 Tooltip 說原因(沒有字的鈕:名稱一行、原因一行),讀屏固定念原因(`aria-describedby`)。長相 = 下方「狀態疊加」表 `aria-disabled` 列。沒給原因照舊原生停用。規則與出處住 `ds-canonical/references/keyboard-model-canonical.md`「一串裡停用、但說明原因的項目」的「單獨的按鈕與 assist chip」,`button.spec.md`只放指標;`asChild` 不適用
- disabled 時互動色 / 狀態色完全移除，統一回到 neutral——避免「可用但弱化」的視覺誤導
- danger 在 disabled 時同樣消失，呈現與非 danger 版本相同的外觀
- `pressed` + disabled 並存:**disabled 視覺優先**——pressed 底色被 disabled token 取代(state > emphasis,同 M24 precedence;`aria-pressed` 語意仍保留)
- 常見誤解:「disabled 時 badge 還能傳達待辦數」——badge 不應與 disabled / loading 並存(使用者無法互動,計數成誤導;規則同 loading 段)

## 載入中的長相與機制

規則留在 `button.spec.md`「loading」。

**CircularProgress 永遠在左側(`startIcon` 位置)**,方向與行動發起一致:

## secondary × neutral 已按下改成疊層(2026-09-29)

規則留在 `button.spec.md`「pressed（toggle）」。

`pressed` 設定時 Button 自動寫入 `aria-pressed` + `data-state`，由 `variant × pressedTone` compoundVariants 套樣式。**僅 `secondary` / `tertiary` / `text` 有視覺；primary / link 無效果**。**`secondary` × `neutral` 的已按下是疊層不換底**(2026-09-29,待辦總帳 N7):secondary 的靜止底是 `--surface`(「底」),依 `color.spec.md`「Hover 換色配對總則」第 2 列「底不換、疊一層」用 `bg-interaction-selected` 家族;換底的話深色 `--surface` 與 `--neutral-selected` 都是白 8%,已按下會跟未按下一模一樣(#1E1E1E)。淺色疊層結果與換底相同,階梯仍是 2→3→4。

## 開啟中給每個 variant(2026-09-29 補 primary / link)

規則留在 `button.spec.md`「狀態疊加(開啟中 / pressed / aria-disabled)」。

| 浮層觸發鈕開啟中(`data-state=open`) | 維持該按鈕自己的 hover:secondary / tertiary 字與框 `primary-hover`;text 底 `neutral-hover`;**primary 底 `primary-hover`;link 字 `primary-hover`**;danger 用自己的 `error-hover`(primary+danger 底、secondary+danger 字與框、text+danger 字)。2026-09-29(待辦總帳 C13)補 primary / link:「開啟中」這件事對每個 variant 意思都一樣(浮層是它打開的),DS 既已選「給」,就不為單一 variant 開例外,這兩個 variant 只是同一條規則的落地([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L79-L84)) |

## data-unbounded 的公式與數字

規則留在 `button.spec.md`「`data-unbounded` attribute(2026-04-22 v5 canonical)」。

Button 自動加 **`data-unbounded="true"`** attribute 當 **`variant === 'text'` OR `dismiss === true`** 任一成立。這是 DS-wide 視覺邊界 marker,讓容器(如 SurfaceHeader)可用 CSS selector 對無視覺邊界 button 套 layout 調整。

**實際應用**:`SurfaceHeader` 內建 CSS rule(SSOT 在 `overlay-surface.tsx` `CHROME_UNBOUNDED_SLOT`,此處僅引述不重述完整公式;`SurfaceFooter` 不套此 rule):
寫法 = `styles/base.css` `line-bleed`:上下外距各 (標題一行 `--surface-chrome-slot-h` − 鈕高 `--field-height-sm`) ÷ 2;右側操作區裡的鈕改由整區縮位(同檔 `ACTIONS_GROUP_SLOT`)。
→ slot 高度由 `--surface-chrome-slot-h` 參數化(default 衍生 `calc(var(--font-body-lg-size)*1.5)`=24;Popover-tier override = `COMPACT_HEADER_SLOT` 衍生 21;皆 title 字級改自動跟)
→ default(md): my=-2px / lg: my=-4px
→ 效果:Button native size 不變(sm 28/32,命中區亦同 —— 命中 ≡ 可視,owner = `ds-canonical/references/hit-area-canonical.md`),**layout 佔位縮到 24**(等效 xs 幾何),header = 24 + 2×tight = 48/56 = `--chrome-header-height` ✓

**詳**:`patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」+ `packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`「Chrome header 選型 canonical」。

**Consumer 無需手動加**:Button 自動設。若 consumer 自刻非 Button 的 unbounded control(罕見),可手動加 `data-unbounded="true"` 加入 canonical。**反面的記號**(0.1.0-beta.160,BL-082 C2 / C3):`primary` / `secondary` / `tertiary` 自動帶 class `framed-control`(寫在 `buttonVariants` 畫框的那一組 class 裡;`text` / `link` 沒有框、不帶)= 看得見框的控件,沒有樣式 —— 貼內容的小容器那一邊直接碰到它時,容器自己給 `loose`;規則與誰帶記號只住 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`「元件角色」的「看得見框的控件的記號」段。

## 寬度參數改名(2026-11-15)

規則留在 `button.spec.md`「垂直排列」。

**寬度參數**(2026-11-15,user 2026-11-11 決策頁「尺寸:甲」):Button 的寬度模式叫 `width`,`'hug'`(預設,跟內容)/ `'fill'`(撐滿父容器);直排的 `<ButtonGroup>` 裡沒傳時自動 `'fill'`。2026-11-15 前叫布林 `fullWidth`(`fullWidth` = `width="fill"`),已移除、不留舊名(0.x 相容政策,`ds-canonical/references/props-naming.md`「相容政策」)。Button 不收數字寬 —— 按鈕寬度交給內容或版面【AI 推導 2026-11-15:哪個元件收哪些值是 AI 依「每個元件能填的值不完全一樣」這條代價決定的,user 原話沒有點名 Button】(全 DS 規則 `ds-canonical/references/props-naming.md`「尺寸參數」)。

## 橫排裡不被擠的起因與各家寫法

規則留在 `button.spec.md`「橫排裡不被擠(2026-12-04,BL-243)」。

**`width="hug"`(預設)的 Button 放進橫排的 flex 列,不會被擠得比自己的內容窄**:hug 時元件自帶 `shrink-0`(`button.tsx` 的 `sharedClassName`),寬 = 內容(字、圖示、角標、下拉箭頭)與該尺寸最小寬兩者取大。只有圖示的鈕(`iconOnly` / `dismiss`)同樣適用。`asChild` 走同一組 class,一樣不被擠。

- **為什麼放在 Button 本身**:sm / md / lg 的最小寬(`min-w-14` / `min-w-16` / `min-w-20`)是明寫的 `min-width`,它取代了瀏覽器給 flex 項目的「不小於自己內容」自動下限(<https://www.w3.org/TR/css-flexbox-1/#min-size-auto>);沒有 `shrink-0` 時列一擠,按鈕就縮到最小寬、字跑出按鈕外(只有圖示的鈕是 `min-w-0`,能被擠到 0)。2026-12-04 行事曆工具列的「新事件」就是這樣被擠到 56px —— 起因是 user 的問句「你確定圖一下面那個新增事件的按鈕這樣顯示是正確的嗎？root cause?」;修在 Button 是 AI 對既有缺陷的根層判定(BL-243):各列各自補 `shrink-0` 是表層修,下一個新列還會再犯。
- **世界級都把「不被擠」放在按鈕本身**:shadcn/ui button 基底 class 開頭是 `inline-flex shrink-0 items-center justify-center`,圖示尺寸(`size-9` 等)共用同一個基底(<https://github.com/shadcn-ui/ui/blob/9c96bbc1bbcc076aa14f7cf55af1da479220f8bf/apps/v4/registry/new-york-v4/ui/button.tsx#L7>);Radix Themes 所有按鈕共用的 `.rt-BaseButton` 寫 `flex-shrink: 0;`(<https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/_internal/base-button.css#L5>);Primer `.ButtonBase` 寫 `min-width: max-content;`(L4),只有圖示的 `&:where(.IconButton)` 改 `min-width: unset;` 並另寫 `flex-shrink: 0;`(L118、L122)(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L4>、<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L115-L122>)。對照:Ant Design 按鈕基底只寫 `whiteSpace: 'nowrap'`,整個樣式檔沒有 `flexShrink`(<https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/style/index.ts#L37>)—— 本 DS 跟前三家。
- **`width="fill"` 不加**:fill = `w-full`,在橫排裡靠收縮跟鄰居分寬(兩顆 fill 各一半);加了 `shrink-0` 每顆都要 100%,整列爆出去。Primer 的撐滿 `&:where([data-block='block'])` 也只寫 `width: 100%;`,不碰 flex(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L224-L225>)。
- **空間不夠時按鈕怎麼讓位**:不靠被擠 —— 照 `packages/design-system/src/patterns/action-bar/action-bar.spec.md`「末端溢出」先收成只剩圖示、再收進「…」;列裡可壓縮的是搜尋框 / 標題、並排的下拉這類項目,各寫明確下限、先縮到下限按鈕才收(同檔「搜尋框 / 標題」)。consumer 在 `className` 明寫 `shrink` / `flex-1` / `flex-auto` 仍會蓋過(元件自己的 class 排在 consumer 之前:tailwind-merge 裡 `shrink` 與 `shrink-0` 同一組、後者勝;`flex-1` / `flex-auto` 是另一組,但與 shrink 那組衝突,寫在後面一樣拿掉 `shrink-0`),等於自己接手「被擠時字怎麼辦」;DS 的元件與範例沒有這種寫法。
- **閘**:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs`「hug 按鈕不被擠」格(全 story 掃描:每一顆看得見的 hug Button 內容不超出按鈕;放在橫排 flex 列裡的,把列壓成 1px 寬後寬度仍不變;判準與對照組見該檔檔頭)。

## destructive / ghost 兩個值的移除

規則留在 `button.spec.md`「禁止事項」。

- ❌ 沒有 `variant="destructive"` / `variant="ghost"`(shadcn 的名字,[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/button.tsx#L12-L18)):危險操作用 `danger`(搭 primary / secondary / text),低強調用 `variant="text"`。2026-11-15 前這兩個值會在執行期被靜默轉成 primary + danger / text,已移除(0.x 相容政策,`ds-canonical/references/props-naming.md`「相容政策」)

## 離開、做完、往前的外部對照(2026-12-24)

規則留在 `button.spec.md`「Variant — 視覺強調等級」。

同向(2026-12-24 讀):Carbon [Progress modal](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/modal/usage.mdx#L538-L540)「**Next** as a primary button. In the last step of the sequence, the **Next** button label should change to reflect the final action.」;PatternFly [Wizard 做完後那一頁](https://github.com/patternfly/patternfly-org/blob/86410c362f2174b4c09eec33c1843c78c3283595/packages/documentation-site/patternfly-docs/content/components/wizard/wizard.md#L188)「If there's no destination, or the result is already on the current page, make the primary action **Close**.」,字是關閉、做的是做完了;Apple HIG [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)「The Cancel (or Close) button dismisses a sheet without saving any changes.」「The Done button dismisses a sheet after completing a task or explicitly saving changes.」,[Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)「Use the `.prominent` style for key actions such as Done or Submit.」;Material [Filled button](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/button.md#L299-L301)「should be used for important, final actions that complete a flow」,只有「Next」不同:它用低一級的 [tonal](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/button.md#L329-L332),本 DS 沒有這一級。

用字(2026-12-24 讀):Carbon [Modal 變體表](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/modal/usage.mdx#L124)「completion buttons, such as **Complete** or **Done**」;Atlassian [導覽卡](https://atlassian.design/components/spotlight/usage)的主要按鈕「For tours: start with “Next” and conclude the flow with “Done”」;Apple HIG [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) 上面那兩句,Close 是沒存就離開,Done 是做完。不同:PatternFly [Wizard](https://github.com/patternfly/patternfly-org/blob/86410c362f2174b4c09eec33c1843c78c3283595/packages/documentation-site/patternfly-docs/content/components/wizard/wizard.md#L188) 與微軟 [Win32 精靈](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards)做完後寫 Close,後者的原文是「Use Close for Follow-Up and Completion pages.」。本 DS 分開寫:同一個「關閉」又是離開又是做完,讀的人分不出來。
