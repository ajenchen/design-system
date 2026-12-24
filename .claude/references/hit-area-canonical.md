# Hit Area Canonical(滑過與可點範圍)

跨元件 SSOT:**滑鼠停在哪裡、畫面可以怎麼變、點下去打到誰。**
全 DS「滑過時要不要變、變了之後點擊範圍要怎麼對上」只住在本檔;各元件 `spec.md` 與 `color.spec.md` 只寫自己怎麼做,並指回這裡。
要判一個元件:先走「滑過原則」的「判斷順序」四題;可點範圍要多大 →「一-4 細則」;想外擴 →「唯一例外」。

## Authority boundary

本檔擁有滑過原則,以及控件的命中區(懸停回饋形狀與命中區的關係、唯一例外的形狀、外擴的硬限制)。其他的去這裡查:

| 要查什麼 | 住處 |
|---|---|
| 滑過用什麼顏色、巢狀怎麼疊(**要不要變**以本檔為準) | `packages/design-system/src/tokens/color/color.spec.md`「Hover 換色配對總則」 |
| 滑過要不要過渡動畫 | `packages/design-system/src/tokens/motion/motion.spec.md`「hover 回饋不做過渡」 |
| 焦點框怎麼畫 | `focus-canonical.md` |
| 鍵盤怎麼走、滑過才出現的按鈕怎麼走到 | `keyboard-model-canonical.md` |
| 拖曳把手的行為 | `drag-canonical.md`、`packages/design-system/src/patterns/resize-handle/resize-handle.spec.md` |
| 實際尺寸 | 各元件 `*.spec.md`;行內動作 → `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「尺寸對照」 |
| 某條規則是誰定的、原話 | `hit-area-sources.md` |

**焦點框與命中區互不決定**:焦點框是鍵盤游標的指示器,命中區是滑鼠指標的目標。同一顆鈕的焦點框可以往內畫,命中區照樣只看懸停回饋。

## 滑過原則

> **滑過時畫面會變,只能是為了三件事之一:① 告訴你「這裡可以操作」 ② 叫出這裡能用的按鈕 ③ 給你看資訊。三件事都不是,滑過時什麼都不變。**

〔〕是來源:〔user〕有 user 原話;〔現行〕DS 既有正本;〔AI〕AI 推導;〔AI 判讀〕user 沒點名這一項,AI 理解為照建議做。整份措辭是 AI 寫的,user 2026-09-26 條件式同意。原話 → `hit-area-sources.md`。

### 判斷順序

任何元件(含新元件)照這四題問,第一個答「是」的就停:

1. 這一塊按下去(或拖)有作用嗎?有 → 第一條。
2. 沒有;滑過會叫出按鈕嗎?會 → 第二條:宿主不變,叫出來的照第一條。
3. 沒有;滑過會給資訊嗎?會 → 第三條:浮出提示;觸發處可以變,但不能看起來像按鈕;只有例外清單那兩項可以上淡底。
4. 都沒有 → 第四條:不變。

一塊裡疊著好幾層 → 每層各問一次,再看第五條。

### 一、可以操作的東西

按鈕、連結、分頁、選單項、可點的列與卡片、可點的格、日期、評分星星、把手。

1. 滑鼠停在某個位置,只要這個元件因此出現任何樣式變化(底色、字色、外框、圖示、預覽,不論變的是哪一部分),在那個位置按下去就必須觸發這個元件;把手則是按下去拖得動。〔user N50;「預覽」兩字是 AI 補的,對應一-6〕
2. 點得到的地方不一定要有樣式變化。〔user N50〕
3. 點得到的地方要有明確的游標:按下去會執行、切換、前往的用手形;可以打字的用文字游標;停用的用禁止符號(滑過會出原因提示的也一樣);把手用拖曳或調整大小的游標。〔現行 `inline-action.spec.md`「實作要求」、`field-controls.spec.md`「游標指引」、`src/styles/base.css`(所有 `button`、`[role=button]` 手形)〕
   - 「手形 = 能點」是本 DS 網頁的慣例:同做法有 [Polaris 表格列](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/IndexTable/IndexTable.module.css#L140-L151);[微軟](https://learn.microsoft.com/en-us/windows/apps/develop/input/mouse-interactions)與[蘋果](https://developer.apple.com/design/human-interface-guidelines/pointing-devices)的原生平台不這樣做(箭頭為主,蘋果的手形只給網址連結)。
   - 試算表模式沒選中的格,點下去只是「把格游標移過去」,維持箭頭(指在格裡的勾選框、開關、連結本身除外)。〔AI,世界級未查〕
   - 點浮層外面、點遮罩把浮層關掉,是「離開」,不是操作一個目標:不算這一條,維持箭頭,也不給滑過樣式。〔AI〕
4. 有自己滑過形狀的小控件(按鈕、行內動作、單選圓、勾選框、日期圓、評分星星):**點擊範圍 = 它的滑過形狀**(細則見「一-4 細則」節;評分星星的滑過形狀是每顆星的整個盒,不是星形輪廓)。一般版面裡唯一可以更大的,是**屬於它的標籤元素的整個盒子**(`<label for>`,或包住它的整張選項卡):指在這個盒子裡就等於指在控件上 —— 控件照自己的樣子變,點下去等於點控件(例:勾選框、開關的 label;AI 面板的選項卡只亮單選圓)。一般版面以外還有兩種也可以更大:表格格子裡的布林控件與連結(「適用範圍」表)、線與點(「唯一例外」節)。除了這三種,不在任何標籤元素裡的空白不得擴進點擊範圍。整列、整張卡、整個分頁這種「本身就是目標」的東西,點擊範圍就是它自己的盒子,滑過要不要變照一-2。〔AI;選項卡「整張卡是標籤、只亮單選圓」那一項,user 同意寫入清單〕
5. 滑過會上底色的,只有這一類(例外見三-2);顏色照 `color.spec.md`「Hover 換色配對總則」。〔user #33〕
6. 會「預覽按下去的結果」的元件(評分、日期區間):指標在元件裡、但不在任何目標上的地方(評分:星與星之間的縫;日期:圓與圓之間的縫、圓外的角)時,維持上一個目標的預覽;指標離開整個元件,才收掉滑鼠造成的預覽。預覽亮著時在縫或角裡點下去 = 得到正在預覽的那個值;沒有預覽亮著時,縫與日期圓外的角點下去沒有反應。這是整個元件「確認預覽」,不是把某一天、某一顆星的點擊範圍擴大。〔評分:AI 判讀;日期:user 同意寫入清單〕

### 二、叫出按鈕的那一塊(宿主)

1. 宿主本身能操作(側欄列、樹狀列、選單列、可點的卡片)→ 宿主照第一條,叫出來的按鈕也照第一條;疊在一起照第五條。〔AI〕
2. 宿主本身不能操作(上傳列、輪播、捲動區、表頭空白處、不能點的清單列、對話訊息)→ **宿主自己不變**:不上底色、不換字色、游標不是手形;會變的只有叫出來的按鈕(或捲軸),它們照第一條。〔user #33、B12〕資料表格的列另見三-2。
3. 叫出來的按鈕,鍵盤走到這一塊時也要出現,不能只靠滑鼠。〔現行 `keyboard-model-canonical.md`「鍵盤走到的那顆按鈕必須看得見」,該句自標 AI 推導〕

### 三、給你看資訊的東西

文字提示、截斷的全文、「+N」名單、頭像名片、圖表的數值提示。

1. 觸發資訊的那一塊**可以**有滑過變化,用來告訴你「這裡有資訊可看」(例:欄位說明圖示 ⓘ 平常 `fg-muted`、滑過 `fg-secondary`,`components/Field/field.spec.md`「FieldLabel `info` icon」);但**不能讓人以為點下去會做事**:不上會讓整塊看起來可點的底色(底色的例外只有三-2 那兩項),游標用**一般箭頭**(`cursor-default`;按下去沒有作用)。停用但會說明原因的按鈕不算這一類,游標照一-3。觸發處若是 `<button>`(為了讓鍵盤走得到),`base.css` 會給它手形,要明寫 `cursor-default` 蓋掉。不用問號游標(Ant Design 欄位說明圖示的[做法](https://github.com/ant-design/ant-design/blob/6.6.5/components/form/style/index.ts#L289)):DS 其他只給資訊的觸發處都是箭頭。〔user 2026-09-26;「游標不是手形」:AI〕
2. **例外清單,只有這兩項;清單外一律照三-1。**
   - ① **資料表格的列**:滑過時整列上淡底,幫你橫著讀同一筆資料(閱讀輔助)。〔user #3〕
   - ② **圖表的滑過指示**:長條圖在整個類別的位置上一條淡帶,折線 / 面積 / 散佈 / 雷達圖是一條線,告訴你「提示在講哪一個類別」。顏色與實測 → `components/Chart/chart.spec.md`「滑過指示」。〔user 09-26 圖表灰帶〕

   表格列與圖表的淡帶都用透明底的滑過色 `--neutral-hover`(圖表的線用線的顏色),跟能點的列同一色,所以**能不能按靠游標分**:列與圖上是箭頭,列裡真正能按的東西(勾選格、連結、列上按鈕)才是手形。連結與列上按鈕有自己的滑過;選取欄的勾選格,指到勾選框本身時框會變色,指在格子空白處只有整列的淡底,按下去一樣勾選,試算表模式也一樣(資料欄的勾選框 / 開關不同,見「適用範圍」表)。例外不延伸到其他清單或格狀元件(換一類東西要重新查證,M8)。列裡已經有自己底色的格(試算表的區間格)維持自己的底色,兩個主題相同。〔區間格:AI 建議,user 同意寫入清單〕

### 四、其他東西滑過不變

不能點的卡片、提示框、Tag 本體、徽章、進度條、對話框與浮層本體、不能點的清單列、唯讀的評分(精簡版「★ 4.7」)、月曆的唯讀日期格、步驟條目前那一步(`components/Steps/steps.spec.md`「目前那一步可不可以點」:你就在這裡,點了不會發生任何事;一般箭頭,不是手形也不是禁止符號)……
沒有上面三種用途,就不給任何滑過樣式,游標也不是手形。〔AI〕

### 五、疊在一起時

- 每一層各自照自己那一條判。〔AI〕
- 能操作的宿主裡有自己的按鈕:指到按鈕時,宿主保留自己的滑過、按鈕往上一階;按下去打到最上面那個亮著、能操作的東西。顏色 → `color.spec.md`「巢狀滑過」;命中的讀法 → 下方「巢狀時要逐個控件讀」。〔user #4;資料表格列裡的按鈕同理是 AI 推導〕
  - 例:**網址框**(LinkInput 各模式、表格網址格)= 鉛筆以外都是連結:指到框裡任何地方都出底線與手形,按下去開連結;可編輯時滑過才出現的鉛筆畫在連結上面,按下去進編輯。〔user 2026-11-06、11-10;規則住 `components/LinkInput/link-input.spec.md`「Link 狀態」與 `components/DataTable/data-table.spec.md`「Navigate-valued cell 通用類別」第 1 條〕
- 提示卡開著時,指標移到卡上,卡所在的範圍不算原元件的位置。〔user N50 補充②;[WCAG 2.2 SC 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)〕
- 半透明的淡底蓋在別的內容上會透出來,所以會互相疊住的(頭像堆疊)用挖空讓它們不重疊;元件自己的淡底(`-subtle`)只用在底下沒有別人內容的地方(`color.spec.md`「Drop target」段)。〔頭像挖空:AI 建議,user 同意寫入清單〕

### 世界級對照(有一手原文的才列;範圍另註)

| 用途 | 一手原文 |
|---|---|
| 不能操作就不給回饋 | 微軟:"Don't display visual feedback if an element doesn't support interaction (such as static text)."([Windows mouse interactions](https://learn.microsoft.com/en-us/windows/apps/develop/input/mouse-interactions)) |
| ② 叫出按鈕 | 蘋果:"Let people use the pointer to reveal and hide controls that automatically minimize or fade out."([Pointing devices](https://developer.apple.com/design/human-interface-guidelines/pointing-devices)) |
| ③ 給你看資訊 | 微軟:"Hover over an element to display more detailed info or teaching visuals (such as a tooltip) without a commitment to an action."(同上微軟頁) |
| 例外①表格列 | Carbon:"The data table’s row hover state should always be enabled as it can help the user visually scan the columns of data in a row even if the row is not interactive."([data-table usage.mdx](https://github.com/carbon-design-system/carbon-website/blob/d8783ad2ae3b5e59c58f58311491f8a2c4e62631/src/pages/components/data-table/usage.mdx));反例:[React Aria 表格](https://github.com/adobe/react-spectrum/blob/16eead67e83cf42f3c0ee46ef6eb7a2032778378/packages/react-aria-components/src/Table.tsx#L1809-L1812)不能操作的列滑過不亮,本 DS 照 user #3 不採 |
| 例外②圖表 | Recharts:"It usually shows together with a tooltip to emphasise which part of the chart does the tooltip refer to."([`Cursor.tsx#L125-L130`](https://github.com/recharts/recharts/blob/v3.8.1/src/component/Cursor.tsx#L125-L130));[MUI X Charts](https://github.com/mui/mui-x/blob/6503fbca0b62a298eebe6cf1af619a014a0f16b7/packages/x-charts/src/ChartsAxisHighlight/ChartsAxisHighlightPath.ts#L10-L22) 長條圖同樣有滑過帶 |

## 一-4 細則:控件的懸停回饋形狀 ≡ 命中區

**控件懸停回饋的形狀 ≡ 命中區**:會亮起來告訴你「指標在目標上」的那一塊,必須**剛好**就是那個目標。
圖示與文字是裝在裡面的**內容**,可以比命中區小,**不得比它大**(例:行內動作的懸停底色 = 命中區 = 18,lg 22;裡面的圖示 16,lg 20,不需要對齊)。

一-1 管「亮了的地方要點得到」(亮的是哪一小塊不拘);本節對**有自己滑過形狀的小控件**多要求一件:不多不少(可以更大的只有一-4 列的三種)。兩邊都錯,只有相等是對的:

- 命中比懸停回饋**大** = 畫面上多一條看不見的帶子:搶走底下內容的點擊,掛在這顆鈕上的浮層(提示、選單)也跟著被推遠(`agent-panel-fab.spec.md`「遮擋與貼邊」段「不外推」條)。
- 命中比懸停回饋**小** = 已經亮了卻點不到。

**巢狀時要逐個控件讀**:可點的宿主(卡片、列、分頁)裡有自己的按鈕時,指到按鈕上會**同時亮兩塊**(顏色 → `color.spec.md`「Hover 換色配對總則」的巢狀滑過段)。本條照樣成立:**按鈕那一塊 ≡ 按鈕的命中區**,重疊的地方點到的是最上面那一塊;宿主那一塊只是說「你還在這張卡片裡」。〔兩塊都亮:user #4;以最上面那一塊為準:AI〕

### 為什麼不寫成「命中區 = 可視形狀」(2026-09-24 user 指出這句不夠精確)

因為多數小目標**平時沒有可視邊界**:行內動作靜止時只看得到 16px 圖示,那塊 18px 底色要**懸停才出現**。懸停回饋只有一個形狀,而且本來就是回答「我在不在目標上」的訊號,所以拿它當判準。

它要防的失敗是**單向**的:**看到亮起來卻點不到**。圖示比命中區小不算失敗 —— 瞄著圖示按下去一定打得中。所以規則是「內容 ≤ 命中區 = 懸停回饋」,不是三者全等。

**平時就看得到邊界的按鈕**(一般 `Button`、AgentPanel 入口鈕):滑過只是原來那一塊換色、加陰影或一起放大,沒有另外冒出一塊滑過形狀,所以命中區 = 可視形狀〔AgentPanel 入口鈕:user 2026-09-04;推到一般 `Button`:AI 推導〕。
這句**只管有可視邊界的按鈕**:整列、整張卡這類本身就是目標的東西照滑過原則一-2(點得到的地方不一定要變)。例:步驟條整列點得到、滑過不變,右側空白也點得到;月曆日期格整格點得到、滑過不變,只有手形游標(`components/Calendar/calendar.spec.md`「Cell 規則」滑過條;〔user 2026-11-26〕;user 只對月曆定了「不變色、只有手形」,別的格狀元件要這樣做得另外查證,M8)。

### 適用範圍:這條規則管**控件**,不管**表格的格**(2026-09-24 撤回一次過度外推)

| 適用 | 不適用 |
|---|---|
| **控件**(按鈕、行內動作、指示點、把手):可見回饋形狀 ≡ 命中區,形狀之外不得有**沒有任何回饋**的隱形帶(可以更大的三種見一-4,預覽亮著時的縫與角見一-6) | **資料表格的 cell**:格本來就是互動單位(聚焦 / range / active / 選列),它的回饋畫在列上是世界級常態 |
| **格裡的連結**:命中區 = 框裡鉛筆以外全部(延伸連結,滑過整框出底線 + 手形;`components/LinkInput/link-input.spec.md`「Link 狀態」);試算表模式的例外同下一列 | |
| **格裡的布林控件**(勾選框 / 開關):命中區 = 整格(控件的延伸區),滑過整格出控件自己的滑過色 + 手形。例外:試算表模式沒選中的格,只有控件本身會變色、出手形、點了就切換;空白處控件不變色、維持箭頭,第一下只選格(`components/DataTable/data-table.spec.md`「格的主要動作:整格是點擊範圍」) | |

表格的格為什麼不適用:「滑過畫在列、點擊目標卻是格」是常態。AG Grid、MUI X Data Grid、react-data-grid、Glide Data Grid 四家原始碼都是格接點擊,而且沒有任何一家讓選取格的空白處變成點不到的死區。所以:

- 選取格整格可點:格子空白處滑過只有整列的淡底(格子自己不變),指到勾選框時框會變色;不因為格子自己不變,就把點擊範圍縮到只剩勾選框。
- **列的懸停底色是掃視輔助**(= 滑過原則三-2 例外①):既不宣告「這一列可點」,也不用來推導「格內留白不可點」。
- 不依「有沒有畫格線」分流:格線只差上不上色,點擊行為一樣。

## 本 DS 不採納觸控尺寸建議(user 2026-09-24 裁示)

> 「此外我們在做的是web component ，你他媽不要一直拿觸控裝置的設計原則來規範吧？滑鼠的指標是可以比手指頭精細很多的欸」
>
> (逐字;第一手紀錄 = 待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` N23 列)

本 DS 的目標裝置是滑鼠指標,**不以「手指要多大才點得到」當作命中區的依據**。看過而且明確不採納:
[WCAG 2.5.5(44 CSS px)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)、
[WCAG 2.5.8(24 CSS px)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)、
[Apple HIG buttons(44pt)](https://developer.apple.com/design/human-interface-guidelines/buttons)。

所以「WCAG 2.5.8 ≥24 所以命中撐到 24」這種寫法一律不成立。真的想要目標大一點,做法是**把滑過形狀做大**(平時就看得到邊界的按鈕 = 整顆做大),不是在小圖示外面加一圈看不見的邊。

## 唯一例外:可視形狀先天無法當目標的線與點

**判準只有一題:這個東西的可視形狀,本身有沒有可能被指標瞄準?**
1px 的線、6px 的點**幾乎不可能點**,堅持相等等於宣告它不可用;只有這一類准許外擴。**「小」不等於「線或點」**:16px 的圖示鈕不在此列,它的懸停底色完全可以當目標。

例外的四個條件,缺一不可:

1. 可視形狀是**線或點**(一個維度或兩個維度都退化到指標難以瞄準)。
2. 外擴量與**世界級對照**逐案寫在該元件自己的 `spec.md`(不是寫在本檔,也不是只寫在 tsx 註解)。
3. 外擴**不得越出宿主**。
4. 外擴**不得蓋住別的可點目標**。

### 外擴的硬限制(3 與 4 的具體檢查)

- **不得越出宿主**:外擴後的盒子仍必須落在它所屬的容器內。越界的那一截會蓋在別人的內容上,就是上面說的隱形帶。
- **不得蓋住別的可點目標**:同類目標並排時,外擴量以**相切零重疊**為上限。算法見 `carousel.tsx#CarouselDots`:
  點 6px + 間距 6px → 中心距 12px,所以水平只能各外擴 3px。
- **不得蓋住別人的把手**:反過來也成立 —— 鄰居不得蓋住外擴出去的那一截。做法(`z-index: 1`)與閘 → `resize-handle.spec.md`「視覺 canonical(對齊 DataTable v11)」的「命中區」條、「邊界案例」的「同列多 handle 並存」。
- **不得推遠浮層錨點**:掛 tooltip / popover 的目標,外擴會把浮層的錨點跟著推走;這種目標基本上就不該外擴。

## 命中區現況盤點(只留容易判錯的形狀;量測與經過在各元件規格)

一般的按鈕、滑桿把手照「一-4 細則」就推得出來,不列。這裡**不是全部元件的清單**;列號沿用 2026-09-24 盤點的編號。

| # | 目標 | 命中區 | 容易判錯在哪 | 全文 |
|---|---|---|---|---|
| 1 | 行內動作(`ItemInlineActionButton`) | = 懸停底色 18 / 18 / 22 | 底色比按鈕盒每邊多 1px,那 1px 也要接得到點擊:底色那層不加 `pointer-events-none` | `inline-action.spec.md`「尺寸對照」 |
| 5 | `FileItem` 整列主動作 | 整列 | 蓋在列上的透明按鈕只收鍵盤(`pointer-events-none`),滑鼠點到的是列 | `file-item.spec.md`「Row primary action 鍵盤可達且不 nested-interactive」 |
| 6 | `ResizeHandle` 的 1px 線 | 7px,外推 3px | **線的例外** | `resize-handle.spec.md`「視覺 canonical(對齊 DataTable v11)」 |
| 7 | `CarouselDots` 指示點 | 12×24(現張 30×24) | **點的例外**;相鄰命中盒相切零重疊 | `carousel.spec.md`「指示點的命中區」 |
| 8 | `DateGrid` 日期格 | 同一個**圓** | 方的外擴會吃進圓的四個角,不是線或點就不准;縫與角照一-6 | `date-grid.spec.md`「日期格的命中區 = 可視形狀」 |
| 9 | `Calendar` 月檢視日期格 | **整格** | 滑過不變色,訊號是手形游標;日期數字鈕是同一個目標的鍵盤入口,不是第二個目標 | `calendar.spec.md`「命中區」條 |
| 10 | `SidebarGroupAction` / `SidebarMenuAction` | = 懸停底色 18×18(按鈕盒 16×16,底色每邊多 1px;lg 是 22 與 20) | 不在窄螢幕另加隱形帶;不手刻尺寸,消費 `ItemInlineActionButton` | `sidebar.spec.md`「行內動作的命中區 = 懸停底色」 |
| 11 | `Steps` sm 指示點 | **不是目標**,目標是整列標題 | 點外面 24 的盒子是排版欄寬,不是命中區 | `steps.spec.md`「指示點不是命中目標」 |
| 12 | `Rating`(可以點的) | 每顆星自己的整個盒 = 會出預覽的範圍 | 不貼星形輪廓:星角凹口會變成點不到的死區;不為了 24 撐大 sm 的 20 | `rating.spec.md`「命中區」 |
| 13 | `DataTable` 選取欄(列身格 + 表頭全選格) | **整格**(約 40px) | 格子空白處滑過只有整列的淡底,指到勾選框時框才變色;不適用本規則(「適用範圍」) | `data-table.spec.md`「整 cell 區可點擊」 |
| 15 | `DatePicker.Range` 外框 | 整個外框,含內距與 1px 邊框 | 外框滑過會變,只有裡面兩顆鈕接點擊就違反一-1;Select / Combobox / TimePicker / PeoplePicker 同一條 | `date-picker.spec.md`「結構」段 |

**自己盤點時四種寫法都要掃**(`packages/design-system/src`,排除 `*.stories.tsx`),再逐檔讀,確認誰是按鈕、誰是 `aria-hidden` 的裝飾:
`HIT_AREA|hitArea|hit-area|hitSlop`、`-inset-|before:absolute|after:absolute`、`pointer-events-none`、掛在非按鈕容器上的 `onClick`(前三種一個字都看不到它)。
掃到「點得到」不等於「點了有效」:同一下點擊被兩層各切一次會抵銷,一下點擊只能有一個主人(閘 `scripts/gates/browser/agent-decision-card-option-press-invariant.mjs`)。

## user 原話(逐字,標明哪句是哪次)

→ `hit-area-sources.md`「user 原話」。查某條規則是誰定的、或要改它之前才讀。

## 這條規則的來源總帳(M36:區分 user 拍板與 AI 推導)

→ `hit-area-sources.md`「這條規則的來源總帳」。查某條規則是誰定的、或要改它之前才讀。
