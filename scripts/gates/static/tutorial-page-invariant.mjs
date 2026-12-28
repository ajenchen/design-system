#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md#教學框的間距與標題 「**教學頁的版面只有一個住所** `src/stories-helpers/examples/tutorial-page.tsx`」
 * @implements packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md#教學框的間距與標題 「說明文字的字級、粗細、顏色與上下距照文件樣式，由共用小工具套上。各頁不另設字級或重算距離。」
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「**正本只有一份** `../../stories-helpers/document.css`」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「欄位名稱用 `<Field>` 的 `FieldLabel`，不用圖說」
 * @gate-contract
 *   保證: DS 的教學頁(全部 *.principles.stories.tsx,以及 Patterns 文件頁裡用到教學框的 story 檔)的段落 / 規則版面只來自
 *         stories-helpers/examples/tutorial-page.tsx;各頁不自抄 Rule / Section、不手寫段落 / 規則之間的間距。
 *         2026-12-22 起(user「一律全部換成文件樣式，確保樣式SSOT」)說明文字的樣子只有一份 = stories-helpers/document.css:共用元件與自動「文件」頁
 *         只套那一份的樣式名,自己不寫字級 / 粗細 / 顏色 / 標題與段落的距離(取代 2026-10-07 / 10-27 / 11-11 / 11-12 對標題與間距的決定)。
 *         2026-10-20 起另守:「使用指引」固定三段
 *         (T4 甲)、說明 / 清單 / 連結 / 對錯記號各只有一種寫法、頁根擁有 text-body、Tokens / Patterns 文件頁的段落也是 TutorialSection(T7 甲)。
 *         2026-11-05 起另守:整頁寬度也由共用元件擁有,各頁不自訂(BA-tutorial-width;要限寬的是範例,不是頁)。
 *   紅: 教學頁自抄教學框(看結構不看名字:小元件回傳的區塊以手寫標題開頭,改名照樣紅)、手寫 <h2> / <section>、規則或段落被別的容器包著
 *       (間距不再由共用元件給)、TutorialPage / TutorialSection 直接子層是手寫標題、以標題開頭的區塊、或下一層藏著 ≥ 2 則手刻規則、
 *       直接子層自帶間距(margin / padding / 空白 spacer / style;sm: / [&>*+*]: 這類前綴照樣算;className / style 讀不到值也算)、
 *       TutorialPage 帶間距 / 字級、TutorialPage 帶任何 className / style(整頁寬)、createTutorialRule 不在 module 層、設計原則頁的 story(物件 story 的 render 與 CSF2 函式 story)根節點
 *       不是 TutorialPage、設計原則頁完全沒用共用元件、loose × 2 寫在範例的表單按鈕列以外、共用元件自己寫字級 / 粗細 / 顏色 / 距離或標題級數對不到樣式名、
 *       文件樣式在 document.css 以外又定義一次、自動文件頁寫了歸零以外的值;DS 或 Storybook 的 CSS 有拿每一個節點來比兄弟或第幾個的選擇器(R15);使用指引不是依序三段
 *       UsageSection / 名稱不是「使用指引」、自抄說明元件、caption / noteTone 選項、手寫 LinkTo / 說明清單 / 工具列高度、✓ ✗ ⚠ 記號、清單項或手寫標題帶
 *       對錯記號、範例區只放空元素、Tokens / Patterns 頁手寫 h2 / section 或疊 ≥ 2 塊以標題開頭的區塊 → 指名 file:line,exit 1;
 *       --selftest 以 c6c192a1 與 be2f1324 的真檔(git blob 驗明正身)與合成違規(含 2026-10-14 審查抓到的七種繞法)證明每一條在指定行紅。
 *       任何 .tsx 的 JSX 文字把中文句子斷成兩行(R16,畫面多一個空格)→ 指名後一行的 file:line,exit 1;
 *   綠: 現況 0 筆;合成的乾淨教學頁(含 fragment / 條件式 / .map 包住的規則、render 內定義再回傳 TutorialPage 的小元件、範例裡的產品標題、
 *       左右並排的多欄比較、清單自己的縮排 / 列距、只渲染元件本身的 story)0 筆。純靜態(TypeScript AST)、不讀時間、不開瀏覽器,
 *       重複跑結果相同;掃到 0 個設計原則頁、讀不到共用元件 = 儀器失效(exit 2),不讀成通過。
 *
 * SSOT:packages/design-system/src/stories-helpers/examples/tutorial-page.tsx(元件);packages/design-system/src/stories-helpers/document.css(樣子);
 *       packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md「教學框的間距與標題」(規範文字);
 *       packages/design-system/src/tokens/typography/typography.spec.md「文件樣式」(樣子的規範文字)。
 *
 * 為什麼要有這支(2026-10-14):研究時 66 個設計原則頁 + Action Bar 教學框各自抄一份 Rule / Section,段落標題至少 6 種長相、
 * 段落之間的間距有 16 / 32 / 33 三種(gap + 下方 margin 疊加、或分隔線 + 內距)—— 同一個值散在 60 個檔,只要有一頁照舊寫,② 就漂回去。
 * 收成一個元件之後,這支閘守「不准再繞過它」:
 *
 *   (R1) 設計原則頁(*.principles.stories.tsx)必須用 TutorialPage,且每則 story 的根節點是 TutorialPage —— 物件 story 看 render,
 *        CSF2 函式 story(export 的箭頭函式 / function)看它回傳的 JSX(根節點是同檔定義的小元件時,追到它回傳的根節點;
 *        沒有 render 的物件 story 只渲染元件本身,不在範圍)。
 *   (R2) 教學頁不得自抄教學框,也不得手寫 <h2> / <section>(段落外框只能來自 TutorialSection)。「自抄」看結構、不看名字:
 *        module 層的小元件,回傳的區塊沿著第一個子節點(穿過手寫容器與同檔小元件)先碰到 h1–h6 = 手刻的規則 / 段落外框;
 *        教學頁裡根節點本身就是 h1–h6 的標題小元件也算。其餘 Patterns 文件頁只查小元件,不查 story 本身(那是那一頁的內容)。
 *   (R3) TutorialRule / TutorialSection 的父層(略過 fragment、{運算式}、.map)只能是 TutorialPage / TutorialSection,
 *        TutorialSection 只能在 TutorialPage 裡 —— 否則規則之間的間距是別的容器在給(手寫間距的形狀之一)。
 *   (R4) TutorialPage / TutorialSection 的直接子層(同檔小元件追到它回傳的根節點;範例排版小幫手 ExampleGroup 本身沒有框,
 *        跟手寫元素一樣看):
 *        · 不得是手寫標題(h1–h6)、不得以標題開頭(= 手刻的規則 / 段落外框;2026-10-20 起「標題樣式的一行字」—— span / p / code
 *          加半粗體、大寫小字、text-h* —— 開頭也算,T8)、裡面也不得藏著上下疊的 ≥ 2 塊以標題開頭的區塊
 *          (= 一層之下的手刻規則);左右並排的比較(多欄 grid、橫向 flex)不算疊,但每一欄照樣往下查;
 *        · 不得自帶間距 —— 手寫元素:上下 margin / 上下 padding / 撐高度的空塊(m / mt / mb / my / p / pt / pb / py / h / min-h / size)
 *          與同義的 style 鍵;元件:只看 margin(padding / 高度在它自己的框內)。sm: / hover: / *: / [&>*+*]: 這類前綴不能拿來繞過;
 *          className / style 不是字面值、或用 {...展開},閘讀不到 = 不放行(沒讀到 ≠ 沒有)。
 *        範例裡的產品標題(卡片標題等)在規則裡面,不受影響。
 *   (R5) TutorialPage 的 className / style 不得帶間距(gap / space / m* / p*,含前綴;margin / padding / gap 的 style 鍵)—— 間距由共用元件擁有;
 *        也不得帶字級 / 字色(text-*)—— 內文的樣子由文件樣式擁有(2026-10-20 T2;2026-12-22 起 = document-text)。
 *   (R13) TutorialPage 不收 className / style / {...展開}(2026-11-05,BA-tutorial-width):整頁寬度跟間距、字級一樣由共用元件擁有。
 *        原本 31 則各自給整頁寬(10 種值);給頁根一個共用寬會讓範例溢出(720px 溢出 17 則、1024px 還有 4 則),所以限寬落在
 *        需要它的範例上 —— 規則的範例區 = createTutorialRule({ examplesClassName }),規則外的表格 / 示範塊 = 自己容器的 class;
 *        段落文字跟著頁寬走(與其餘頁相同)。
 *   (R6) createTutorialRule(…) 只能在 module 層呼叫(寫在 render 裡會每次重建元件;story-rules.md「元件一律定義在 module 層」)。
 *   (R7) 「loose × 2」(calc(var(--layout-space-loose) * 2))在 story 檔與 stories-helpers 都不寫:說明頁的標題與段落距離由文件樣式給(2026-12-22;
 *        之前這是教學頁段落 / 規則之間的距離,唯一住所是 tutorial-page.tsx),寫了 = 手寫段落 / 規則 / 範例堆疊間距。
 *        元件 / pattern 原始碼(非 story、非 stories-helpers)不在 R7 範圍:產品畫面的區塊 ↔ 區塊本來就是這一級(layoutSpace 規則 3「組 ↔ 組」,user 2026-11-06 #18)。
 *        放行三種,其餘照紅。(一)(2026-12-22,BL-826)**檢視頁的左右兩欄**:className(字面字串)同時有 `grid`、一個
 *        「彈性欄 + 固定寬檢視欄」的兩欄樣板(例:`grid-cols-[1fr_320px]`,可帶斷點前綴)與 `gap-[calc(var(--layout-space-loose)*2)]`。兩欄各有小標、
 *        是兩組內容(layoutSpace.spec.md 規則 3「組 ↔ 組」= loose × 2),不是上下段落的距離。
 *        (二)(2026-11-11)範例裡的**表單按鈕列** —— `<ButtonGroup>`,或子層只有 `<Button>` 的容器 —— 自己 className(字面字串)上的
 *        `mt-[calc(var(--layout-space-loose)*2)]`。依據 layoutSpace.spec.md 規則 3「表單欄位 → 跟在後面的表單按鈕列 = loose × 2」(user 2026-11-10
 *        PR #172 決策頁留言);那是範例畫面本身(consumer 照抄的產品寫法),不是教學頁的段落間距,值由 section-gap-invariant 表單 8 列量像素在守。
 *        其他形狀(gap / 帶前綴 / 容器混了非按鈕 / className 不是字面字串 / 包的是 ButtonGroup 而非按鈕)照紅。
 *        (三)(2026-12-23)範例畫面裡**上下疊的幾塊,每一塊都以自己的標題(h1–h6)開頭**:`flex flex-col gap-[calc(var(--layout-space-loose)*2)]`。
 *        這就是規則 3「組 ↔ 組」的不畫線寫法。拿同一個形狀在教學頁手刻段落 / 規則,由 R4、R12 紅(「≥ 2 塊以標題開頭的區塊」),不靠 R7。
 *        顯示數值的不算寫間距(2026-12-25):`<LivePx length="calc(2 * var(--layout-space-loose))" />` 只把這個長度現在幾 px 印成字(anatomy-utils.tsx),
 *        只認從 anatomy-utils 匯入的 LivePx、而且只認 `length` 那一個字面字串;同一個標籤的其他屬性、別的元件照紅。
 *   (R8) 共用元件的骨架:頁根 = `document-flow`(不收別的 class)、段落 = <section data-document-level> + 照級數的 DocumentHeading、
 *        級數 1–4 → 標籤 h1–h4 → 樣式名 document-h1–h4 逐一對上(標籤與樣子不會各走各的)、標題底下的說明 = document-text、不出現 --layout-space-bottom;
 *        (2026-10-20)使用指引三段段名 = 何時用 / 何時不用 / 和相近元件怎麼選、沒有 noteTone、
 *        判斷「有沒有範例」用 Children.toArray(不是 Children.count)。
 *   (R9) 設計原則頁的「使用指引」(UsageGuidance):story 名稱「使用指引」、TutorialPage 底下依序剛好三段
 *        <UsageSection kind="when" / "whenNot" / "siblings">(T4 甲);沒有 UsageGuidance 的頁必須是被接受的舊 split style
 *        (category-templates.md「Legacy aliases 接受」,例:InlineEdit);UsageSection 不准用在別則 story;不准手寫同名 TutorialSection。
 *   (R10) 單一住所(T6 / T3 / T5):不自定說明元件(根節點是 caption / footnote 字級的小元件)、createTutorialRule 不帶 caption / noteTone、
 *        不手寫 LinkTo(用 StoryLink)、不手寫說明清單(用 TutorialList;排成 flex / grid 的範例清單不算)、對錯記號只用 ✅ / ❌
 *        (規則標題與 ExampleCaption 不得用 ✓ ✗ ✕ ✔ ✘ ⚠)、清單項與手寫標題不以對錯記號開頭(對錯寫在規則標題 / 說明)、
 *        規則範例裡不逐顆寫 self-start(自然寬度 = createTutorialRule({ naturalWidth }))、
 *        不手刻工具列 / 標題列(橫向置中一列寫死 px 高度;工具列示範框用 ChromeHeader,T9)。
 *   (R11) 規則的範例區不放空元素(<div /> 這類畫不出東西卻佔一段範例區;T13)。
 *   (R12) Tokens / Patterns 文件頁(tokens/** 與 patterns/** 的 *.stories.tsx,不論有沒有 import 共用元件):story 裡疊了 ≥ 2 塊以標題
 *        (h1–h6,或大寫小字 / text-h* / 半粗體的一行字)開頭的區塊 = 手刻的段落 → 改用 TutorialPage + TutorialSection(T7 甲);
 *        這些頁手寫 <h2> / <section> 也由 R2 收(chrome / 浮層標題槽 *Header 裡的 <h2> 是範例的產品標題,不算)。
 *   (R14) 文件樣式只有一份(2026-12-22,user「一律全部換成文件樣式，確保樣式SSOT」;typography.spec.md「文件樣式」)。取代原本的 R14「標題區 → 內容
 *        數幾塊」:文件樣式的標題下方固定一個距離,不再數。守六件:
 *        · 樣式名(`@utility document-*`)與它的常數(`--document-*`)只在 stories-helpers/document.css 定義,DS 與 .storybook 的別支 CSS 不得再定義;
 *        · document.css 自己的長度一律由 token 或行高推出,字面長度只有兩個:說明最寬 760px、格線 1px;
 *        · 自動「文件」頁(.storybook/docs-page.css)只寫「哪個節點套哪個樣式名」:`@apply` 只接 document-*,其餘宣告只准把 Storybook 預設歸零
 *          (0 / none / normal / inherit / contents)與頁面底色 var(--canvas);
 *        · 共用小工具(tutorial-page / section-heading / document)不寫字級、粗細、行高、字距、字色、間距 —— 唯一例外是範例彼此的 loose(範例的排法,
 *          不是文件文字);example-captions 與 anatomy-utils 還排範例與標註,間距不看,其餘照看;
 *        · typography.spec.md「文件樣式」對照表的標題 1–4(字級、粗細、上方倍數)與最寬跟 document.css 是同一組值(規格寫的 = 畫面用的);
 *        · 小工具與自動文件頁用到的每一個 document-* 樣式名都真的存在(打錯字的 class 不會報錯,只會沒樣式)。
 *        畫出來的像素(自動文件頁與三種單頁同一份樣子)由 doc-heading-inventory-invariant 逐則 story 量。
 *   (R15) DS 與 Storybook 的 CSS 不得有「拿頁面上每一個節點來比兄弟或第幾個」的選擇器(2026-12-22)。瀏覽器比過一次就把那個節點的容器記成
 *        「受兄弟位置影響」,之後容器裡每掛上或拿掉一個節點,整個容器的樣式都重算;表格捲動時就是每一批新列重算整張表。
 *        三件同時成立才紅:① 主體(最右邊那一段)沒有 class / id / 屬性可以先篩(只有 *、div、span、:not()、:where() 這類);
 *        ② 主體左邊接 + 或 ~,或主體帶 :nth-*;③ 更左邊沒有祖先段的 class / id / 屬性(有的話瀏覽器先用祖先名單整條跳過)。
 *        逐種寫法實測(展示「整合範例」慢捲 1500px 重算的節點數):「.x + *」「.x ~ *」「.x + div」「:nth-child(2)」都是 5.8 萬以上;
 *        「.祖先 > * + *」「.x > *」「.x:not(:last-child)」與沒有這條規則一樣,約 9 千。class 裡的 [&+*]: / [&~*]: 編出來是同一種,一起看。
 *
 *   (R16) 中文句子中間不換行(2026-12-22):JSX 的文字裡換一行,畫面上就多一個空格(「高度 完全對齊」)。看 packages/design-system/src 底下
 *        全部 .tsx(展示、設計規格、設計原則、共用小工具與元件)的 JSX 文字與標籤參數的字串:同一段文字裡前一行最後一字與後一行第一字,
 *        兩邊都是中文字、有一邊是全形標點、或一邊中文字另一邊半形標點 → 紅。中文字與英文字母、數字之間本來就要空一格,不算;
 *        文字與標籤(<code> 這類)之間換行不會多出空格,也不算。看不到的:`{}` 裡的樣板字串與用 + 接起來的字串。
 *
 *   (R17) 圖說不當欄位名稱用(2026-12-28;story-rules.md「範例最高準則」):ExampleCaption,或手寫的小字 / 淡色一行(<p>、<span>、<div>、<label> 帶 text-caption /
 *        text-fg-muted / text-fg-secondary / document-caption),下一個就是欄位控件,而且
 *        · 圖說去掉括號後與控件的 aria-label 相同或一個包含另一個(同一個變數也算)→ 它就是這個欄位的名稱;或
 *        · 控件自己沒有名稱(沒有 aria-label / aria-labelledby),圖說去掉括號後沒有句子的標點 → 讀者只能把它當名稱。
 *        改用 <Field><FieldLabel>。看全部 *.stories.tsx。✅ / ❌ 開頭、有句號或逗號的說明句不算。
 *        限度:只看原始碼裡前後相鄰的兩個元素(後者往下穿過單純包一層的容器),接在 `{}` 裡的樣板、另外拆成元件的圖說看不到;設計規格頁的 SpecLabel 是規格標註,不看;
 *        「可調整」「已停用」這類狀態名、控件另有自己的名稱時不算;頭像這類不能編輯的值不看(名稱用 DescriptionItem,靠人看)。
 *
 * 教學頁的範圍:全部 *.principles.stories.tsx(R1–R11、R13),加上 tokens/** 與 patterns/** 裡 import 共用元件的 *.stories.tsx(R2–R6、R10、R11、R13);
 * 其餘 Tokens / Patterns 文件頁只收「自抄教學框小元件」、手寫 <h2> / <section>(R2)與手刻段落清單(R12)。
 *
 *   node scripts/gates/static/tutorial-page-invariant.mjs              判定(exit 0 綠 / 1 紅 / 2 儀器失效)
 *   node scripts/gates/static/tutorial-page-invariant.mjs --selftest   對照組
 *   node scripts/gates/static/tutorial-page-invariant.mjs --root=<dir> 判定另一棵樹(例:c6c192a1 的 export,證明舊寫法會紅)
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import ts from 'typescript'
import { utilityBase } from '../../lib/class-token.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { DOC_HEADING_LEVELS, documentHeadingSpec } from '../../lib/doc-heading-zones.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const SELF = 'scripts/gates/static/tutorial-page-invariant.mjs'
export const HELPER = 'packages/design-system/src/stories-helpers/examples/tutorial-page.tsx'
// 規則標題 / 說明(SectionTitle / SectionDescription)的定義住同資料夾的 section-heading.tsx,由 tutorial-page.tsx 匯入再轉出
// (BL-024 DT6:非 story 的探針檔要用區段標題,又不能把範例層 —— 含 @storybook/addon-links —— 帶進 build:dts 的宣告檔)。
// R8 量標題級數時一併讀它;tutorial-page.tsx 沒有從 './section-heading' 匯入時不讀(不拿無關的檔充數)。
export const HEADING_HELPER = 'packages/design-system/src/stories-helpers/examples/section-heading.tsx'
/** 文件樣式的唯一正本 */
export const DOCUMENT_CSS = 'packages/design-system/src/stories-helpers/document.css'
/** 文件樣式的規範文字(角色對照表) */
export const TYPOGRAPHY_SPEC = 'packages/design-system/src/tokens/typography/typography.spec.md'
/** 自動「文件」頁的樣式接線 */
export const DOCS_PAGE_CSS = '.storybook/docs-page.css'
/** 只套文件樣式、自己不寫任何文字樣式與間距的小工具 */
export const STYLE_HELPERS = [HELPER, HEADING_HELPER, 'packages/design-system/src/stories-helpers/examples/document.tsx']
/** 同時排範例與標註的小工具:只看字級、行高、字距 */
export const LAYOUT_HELPERS = ['packages/design-system/src/stories-helpers/examples/example-captions.tsx', 'packages/design-system/src/stories-helpers/anatomy/anatomy-utils.tsx']
const SRC = 'packages/design-system/src'

export class InstrumentError extends Error {}

const HEADING = /^h[1-6]$/
// 以下三組都比對「去掉 variant 前綴之後的本體」(utilityBase):sm: / hover: / *: / [&>*+*]: 這類前綴不能拿來繞過
/** 頁 / 段落裡的手寫塊在塊距上再加一段:上下 margin、上下 padding、空塊撐高度(spacer) */
const BLOCK_SPACING = /^-?(?:m[tby]?|p[tby]?|h|min-h|size)-/
/** 元件(大寫標籤)的 padding / 高度是它自己框內的事,只有 margin 落在塊與塊之間 */
const BLOCK_MARGIN = /^-?m[tby]?-/
/** 有內容的手寫塊:高度是它自己的內容框(範例畫布),只看上下 margin / padding(2026-10-20:elevation 層級對比的 h-52 畫布) */
const BLOCK_PAD_MARGIN = /^-?(?:m[tby]?|p[tby]?)-/
const SPACING_UTILITY = /^-?(?:gap(?:-[xy])?|space-[xy]|[mp][trblxyse]?)-/
/** style 的鍵(去掉連字號、轉小寫後)—— 與上面兩組 class 同義 */
const STYLE_BLOCK_SPACING = /^(?:margin|padding)|^(?:min)?(?:height|blocksize)$/
const STYLE_MARGIN = /^margin/
const STYLE_PAGE_SPACING = /^(?:margin|padding|gap|rowgap|columngap)/
const CLASS_HELPERS = /^(?:cn|clsx|classnames|cx|twMerge)$/
const LOOSE_TIMES_TWO = /calc\(\s*var\(\s*--layout-space-loose\s*\)\s*\*\s*2\s*\)|calc\(\s*2\s*\*\s*var\(\s*--layout-space-loose\s*\)\s*\)/

/** 一筆命中 */
const hit = (rule, file, sf, node, message) => {
  const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
  return { rule, file, line: line + 1, message }
}
const lineOf = (sf, node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1

const tagName = (sf, el) => (ts.isJsxElement(el) ? el.openingElement.tagName : el.tagName).getText(sf)
const isJsx = (n) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
const isFragment = (sf, n) => ts.isJsxFragment(n) || (ts.isJsxElement(n) && /^(?:React\.)?Fragment$/.test(tagName(sf, n)))
const attrs = (el) => (ts.isJsxElement(el) ? el.openingElement.attributes : el.attributes).properties
const unwrap = (e) => {
  while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression?.(e))) e = e.expression
  return e
}

/**
 * className 的 class(字面值,含 cn(…) / 條件式 / 樣板字串裡的字面值)。
 * 值來自變數 / 其他函式呼叫 = dynamic:閘讀不到,呼叫端一律當「無法證明沒有間距」處理(沒讀到 ≠ 沒有)。
 */
function classInfo(el) {
  const a = attrs(el).find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'className')
  if (!a?.initializer) return { tokens: [], dynamic: false }
  const texts = []
  let dynamic = false
  const source = (e) => {
    e = unwrap(e)
    if (!e) return
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) { texts.push(e.text); return }
    if (ts.isTemplateExpression(e)) { texts.push(e.head.text); for (const s of e.templateSpans) { source(s.expression); texts.push(s.literal.text) } return }
    if (ts.isConditionalExpression(e)) { source(e.whenTrue); source(e.whenFalse); return }
    if (ts.isBinaryExpression(e)) {
      const op = e.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) { source(e.right); return }
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.PlusToken) { source(e.left); source(e.right); return }
    }
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && CLASS_HELPERS.test(e.expression.text)) { for (const x of e.arguments) source(x); return }
    if (ts.isArrayLiteralExpression(e)) { for (const x of e.elements) source(x); return }
    if (e.kind === ts.SyntaxKind.FalseKeyword || e.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined')) return
    dynamic = true
  }
  if (ts.isStringLiteral(a.initializer)) texts.push(a.initializer.text)
  else if (ts.isJsxExpression(a.initializer)) source(a.initializer.expression)
  else dynamic = true
  return { tokens: texts.join(' ').split(/\s+/).filter(Boolean), dynamic }
}
const classNameOf = (el) => classInfo(el).tokens.join(' ')

/** style 物件的鍵;不是字面物件、或有展開 / 計算鍵 = dynamic。沒有 style → null */
function styleInfo(el) {
  const a = attrs(el).find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'style')
  if (!a) return null
  const obj = a.initializer && ts.isJsxExpression(a.initializer) ? unwrap(a.initializer.expression) : null
  if (!obj || !ts.isObjectLiteralExpression(obj)) return { keys: [], dynamic: true }
  const keys = []
  let dynamic = false
  for (const p of obj.properties) {
    if ((ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) keys.push(p.name.text)
    else dynamic = true
  }
  return { keys, dynamic }
}

/** 一個元素自己帶的間距:class(去前綴後比對)、style 鍵、讀不到的值(dynamic className / style、{...展開})。 */
function ownSpacing(el, classRe, styleRe) {
  const found = []
  const { tokens, dynamic } = classInfo(el)
  for (const t of tokens) if (classRe.test(utilityBase(t))) found.push(`\`${t}\``)
  if (dynamic) found.push('className 不是字面值(閘讀不到,無法證明沒有間距)')
  const st = styleInfo(el)
  if (st) {
    for (const k of st.keys) if (styleRe.test(k.replace(/-/g, '').toLowerCase())) found.push(`style.${k}`)
    if (st.dynamic) found.push('style 不是字面物件(閘讀不到,無法證明沒有間距)')
  }
  if (attrs(el).some((p) => ts.isJsxSpreadAttribute(p))) found.push('{...展開屬性}(閘讀不到,無法證明沒有間距)')
  return found
}

/** 有框的手寫盒子(border / rounded / shadow / 不透明底色)= 範例本身:padding / 高度在它自己的框內,跟元件一樣只看 margin */
function isFramed(el) {
  return classInfo(el).tokens.map(utilityBase).some((b) => /^(?:border|rounded|shadow)(?:-|$)/.test(b) || (/^bg-/.test(b) && b !== 'bg-transparent'))
}
/** 沒有任何子節點(自閉合或只有空白)= 只撐高度的空塊 */
const isEmptyEl = (el) => ts.isJsxSelfClosingElement(el) || (ts.isJsxElement(el) && el.children.every((c) => (ts.isJsxText(c) && !c.text.trim()) || (ts.isJsxExpression(c) && !c.expression)))

/** 並排的容器(多欄 grid、橫向 flex):裡面以標題開頭的塊是左右比較的欄,不是上下疊的規則。 */
function isSideBySide(el) {
  const bases = classInfo(el).tokens.map(utilityBase)
  if (bases.some((b) => /^(?:inline-)?grid$/.test(b)) && bases.some((b) => /^grid-cols-(?:[2-9]|\d{2,}|\[.+\])$/.test(b))) return true
  if (bases.some((b) => /^(?:inline-)?flex$/.test(b)) && !bases.some((b) => /^flex-col/.test(b))) return true
  return false
}

/** 子節點攤平:fragment、{運算式}(含條件式與 .map 回傳的 JSX)都透明。 */
function flattenNodes(sf, children) {
  const out = []
  const visitExpr = (e) => {
    if (!e) return
    if (isJsx(e) || ts.isJsxFragment(e)) return visitNode(e)
    if (ts.isParenthesizedExpression(e)) return visitExpr(e.expression)
    if (ts.isConditionalExpression(e)) { visitExpr(e.whenTrue); visitExpr(e.whenFalse); return }
    if (ts.isBinaryExpression(e)) { visitExpr(e.left); visitExpr(e.right); return }
    if (ts.isCallExpression(e)) { for (const a of e.arguments) visitExpr(a); return }
    if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) {
      if (ts.isBlock(e.body)) { for (const st of e.body.statements) if (ts.isReturnStatement(st)) visitExpr(st.expression) } else visitExpr(e.body)
      return
    }
    if (ts.isArrayLiteralExpression(e)) { for (const x of e.elements) visitExpr(x) }
  }
  const visitNode = (n) => {
    if (isFragment(sf, n)) { for (const c of n.children) visitChild(c); return }
    out.push(n)
  }
  const visitChild = (c) => {
    if (ts.isJsxText(c)) return
    if (ts.isJsxExpression(c)) return visitExpr(c.expression)
    visitNode(c)
  }
  for (const c of children) visitChild(c)
  return out
}
const flatChildren = (sf, el) => (ts.isJsxElement(el) || ts.isJsxFragment(el) ? flattenNodes(sf, el.children) : [])

/** 第一個子節點(略過空白與 {/* 註解 *\/});前面是非空白文字或不是 JSX 的 {運算式} → null(不是「以它開頭」) */
function firstChild(sf, el) {
  if (!(ts.isJsxElement(el) || ts.isJsxFragment(el))) return null
  for (const c of el.children) {
    if (ts.isJsxText(c)) { if (c.text.trim()) return null; continue }
    if (ts.isJsxExpression(c) && !c.expression) continue
    return flattenNodes(sf, [c])[0] ?? null
  }
  return null
}

/** 名字 → 這個名字是否為 createTutorialRule(…) 的產物(本檔 module 層)。 */
function tutorialRuleNames(sf) {
  const names = new Set()
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue
    for (const d of st.declarationList.declarations) {
      if (d.initializer && ts.isCallExpression(d.initializer) && d.initializer.expression.getText(sf) === 'createTutorialRule' && ts.isIdentifier(d.name)) names.add(d.name.text)
    }
  }
  return names
}

/** 函式(箭頭 / function)回傳的 JSX 根節點;回傳的不是 JSX → null */
function fnRoot(fn) {
  let body = fn?.body
  if (!body) return null
  body = unwrap(body)
  if (isJsx(body) || ts.isJsxFragment(body)) return body
  if (ts.isBlock(body)) {
    const ret = body.statements.filter(ts.isReturnStatement).pop()
    const e = unwrap(ret?.expression)
    return e && (isJsx(e) || ts.isJsxFragment(e)) ? e : null
  }
  return null
}

/** module 層的函式元件:[{ name, fn, decl, exported }] */
function moduleFunctions(sf) {
  const out = []
  for (const st of sf.statements) {
    const exported = !!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    if (ts.isFunctionDeclaration(st) && st.name && st.body) out.push({ name: st.name.text, fn: st, decl: st, exported })
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
      const init = unwrap(d.initializer)
      if (ts.isIdentifier(d.name) && init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) out.push({ name: d.name.text, fn: init, decl: d, exported })
    }
  }
  return out
}

/** 同檔裡定義的小元件:從 from 往外一層層找(render 函式本體 → … → module 層),名字 → 它回傳的 JSX 根節點 */
function resolveLocal(sf, name, from) {
  const search = (stmts) => {
    for (const st of stmts) {
      if (ts.isFunctionDeclaration(st) && st.name?.text === name) return fnRoot(st)
      if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
        const init = unwrap(d.initializer)
        if (ts.isIdentifier(d.name) && d.name.text === name && init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) return fnRoot(init)
      }
    }
    return null
  }
  for (let p = from; p; p = p.parent) {
    if (ts.isBlock(p) || ts.isSourceFile(p)) { const r = search(p.statements); if (r) return r }
  }
  return null
}

/**
 * 結構判斷(不看名字):一個節點是否「以手寫標題開頭」—— 沿著第一個子節點往下走(穿過 fragment、手寫容器、同檔小元件、
 * 範例排版小幫手 ExampleGroup / CaptionedExamples),先碰到 h1–h6 就是。共用元件(Tutorial*)、外部元件(範例)、
 * 並排容器(多欄 grid / 橫向 flex)停下。回傳標題標籤或 null。ctx = { isTutorialTag, isStackHelper }
 */
function leadingHeading(sf, node, ctx, depth = 0) {
  if (!node || depth > 8) return null
  if (isFragment(sf, node)) return leadingHeading(sf, firstChild(sf, node), ctx, depth + 1)
  if (!isJsx(node)) return null
  const t = tagName(sf, node)
  if (HEADING.test(t)) return t
  if (/^[A-Z]/.test(t) || t.includes('.')) {
    if (ctx.isTutorialTag(t)) return null
    if (ctx.isStackHelper(t)) return ts.isJsxElement(node) && !isSideBySideHelper(sf, node) ? leadingHeading(sf, firstChild(sf, node), ctx, depth + 1) : null
    const r = resolveLocal(sf, t, node)
    return r ? leadingHeading(sf, r, ctx, depth + 1) : null
  }
  if (!ts.isJsxElement(node) || isSideBySide(node)) return null
  return leadingHeading(sf, firstChild(sf, node), ctx, depth + 1)
}

/** 範例排版小幫手的 layout 不是直排(CaptionedExamples layout="row" / "wrap")= 並排 */
function isSideBySideHelper(sf, el) {
  const a = attrs(el).find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'layout')
  return !!a?.initializer && ts.isStringLiteral(a.initializer) && a.initializer.text !== 'column'
}

/**
 * 結構判斷:node 底下(只走手寫元素、同檔小元件、範例排版小幫手,不進外部元件)有沒有一個上下疊的容器,裡面 ≥ 2 塊
 * 以手寫標題開頭(= 手刻的規則清單)。回傳那個容器或 null。並排容器本身不算疊,但它的每一欄照樣往下查。
 */
function stackedHeadingBlocks(sf, node, ctx, depth = 0) {
  if (!node || depth > 8) return null
  let stacked
  if (isJsx(node) && (/^[A-Z]/.test(tagName(sf, node)) || tagName(sf, node).includes('.'))) {
    const t = tagName(sf, node)
    if (ctx.isTutorialTag(t)) return null
    if (!ctx.isStackHelper(t)) {
      const r = resolveLocal(sf, t, node)
      return r ? stackedHeadingBlocks(sf, r, ctx, depth + 1) : null
    }
    stacked = !isSideBySideHelper(sf, node)
  } else stacked = ts.isJsxElement(node) && !isFragment(sf, node) && !isSideBySide(node)
  if (!(ts.isJsxElement(node) || ts.isJsxFragment(node))) return null
  const kids = flatChildren(sf, node)
  if (stacked && kids.filter((k) => leadingHeading(sf, k, ctx)).length >= 2) return node
  for (const k of kids) { const r = stackedHeadingBlocks(sf, k, ctx, depth + 1); if (r) return r }
  return null
}

/** 設計原則頁的 story:物件 story 的 render、以及函式 story(CSF2:export 的箭頭 / function 回傳 JSX)→ JSX 根節點 */
function storyRoots(sf) {
  const out = []
  const fromFn = (fn) => {
    let root = null
    const body = fn.body
    if (body && !ts.isBlock(body)) root = unwrap(body)
    else if (body && ts.isBlock(body)) root = unwrap(body.statements.filter(ts.isReturnStatement).pop()?.expression) ?? null
    return root
  }
  for (const st of sf.statements) {
    if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    if (st.modifiers.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) continue
    // export function X() { return … }(CSF2 函式 story)
    if (ts.isFunctionDeclaration(st) && st.name && st.body) { out.push({ name: st.name.text, node: st, root: fromFn(st) }); continue }
    if (!ts.isVariableStatement(st)) continue
    for (const d of st.declarationList.declarations) {
      const init = unwrap(d.initializer)
      if (!init) continue
      // export const X = () => …(CSF2 函式 story)
      if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) { out.push({ name: d.name.getText(sf), node: d, root: fromFn(init) }); continue }
      if (!ts.isObjectLiteralExpression(init)) continue
      const render = init.properties.find((p) => (ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p)) && p.name.getText(sf) === 'render')
      if (!render) continue
      const fn = ts.isPropertyAssignment(render) ? unwrap(render.initializer) : render
      const root = fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) || ts.isMethodDeclaration(fn)) ? fromFn(fn) : null
      out.push({ name: d.name.getText(sf), node: render, root })
    }
  }
  return out
}

// ── 2026-10-20 教學頁稽核(T2–T7 / T13)新增的判斷 ──────────────────────────────────────────────
/** 段落元件:TutorialSection 本身,與「使用指引」的固定段名包裝 UsageSection(它就是一個 TutorialSection) */
const SECTION_TAGS = new Set(['TutorialSection', 'UsageSection'])
/** 「使用指引」固定三段(tutorial-page.tsx USAGE_SECTION_TITLES;category-templates.md「Principles canonical」) */
export const USAGE_KINDS = ['when', 'whenNot', 'siblings']
export const USAGE_TITLES = { when: '何時用', whenNot: '何時不用', siblings: '和相近元件怎麼選' }
/** 手寫成 TutorialSection 的三段段名(含舊寫法「何時不用(…)」「vs 近親」)—— 應改用 UsageSection */
const USAGE_TITLE_LIKE = /^(?:何時用|何時不用|何時不該用|和相近元件怎麼選|vs 近親)/
/** category-templates.md「Legacy aliases 接受」:split style 至少兩個不同的判斷面向 */
const LEGACY_SPLIT = /^(?:WhenToUse|WhenNotToUse|Vs\w*Rule|ContentGuidelines)$/
/** 對錯記號只用 ✅ / ❌(✓ ✗ ✕ ✔ ✘ ⚠ 是 2026-10-20 前各頁各選的另一套) */
const BAD_MARK = /^[✓✗✕✔✘⚠]/
const VERDICT = /^[✅❌✓✗✕✔✘⚠]/
/** 說明開頭的方向箭頭(↑ / ← …)不算內容 */
const CAPTION_ARROW = /^[↑↓←→\s]+/
/** chrome / 浮層的標題槽(ChromeHeader / SurfaceHeader / DialogHeader …):裡面的 <h2> 是範例的產品標題(header-canonical 決策表),不是段落 */
const HEADER_SLOT = /Header$/
/** 手寫的清單排成範例版面(flex / grid)= 範例本身,不是說明清單 */
const LIST_LAYOUT = /^(?:inline-)?(?:flex|grid)$/
/** 一個 JSX 屬性的初始值節點 */
const attrInit = (el, name) => attrs(el).find((p) => ts.isJsxAttribute(p) && p.name.getText() === name)?.initializer ?? null

/** 可見文字的開頭:字串、{字串}、fragment / 元素裡第一段非空白的文字(穿過 <code> 等行內元素) */
function leadingText(n, depth = 0) {
  if (!n || depth > 6) return ''
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text.trim()
  if (ts.isTemplateExpression(n)) return n.head.text.trim()
  if (ts.isJsxExpression(n)) return leadingText(n.expression, depth + 1)
  if (ts.isParenthesizedExpression(n)) return leadingText(n.expression, depth + 1)
  if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
    for (const c of n.children) {
      if (ts.isJsxText(c)) { if (c.text.trim()) return c.text.trim(); continue }
      if (ts.isJsxExpression(c) && !c.expression) continue
      return leadingText(c, depth + 1)
    }
  }
  return ''
}

/** 往上找:是否在某個 chrome / 浮層標題槽(*Header 元件)裡 */
function inHeaderSlot(sf, n) {
  for (let p = n.parent; p && !ts.isSourceFile(p); p = p.parent) if (ts.isJsxElement(p) && HEADER_SLOT.test(tagName(sf, p))) return true
  return false
}

/** 往上找:所在的 module 層 export 名稱(story 名);不在 export 裡 → null */
function enclosingExport(n) {
  for (let p = n; p && !ts.isSourceFile(p); p = p.parent) {
    if (ts.isVariableDeclaration(p) && ts.isVariableStatement(p.parent?.parent) && ts.isSourceFile(p.parent.parent.parent)) return ts.isIdentifier(p.name) ? p.name.text : null
    if (ts.isFunctionDeclaration(p) && ts.isSourceFile(p.parent)) return p.name?.text ?? null
  }
  return null
}

/**
 * 「看起來是標題的一行字」(T7:Tokens 文件頁的 SectionLabel = 大寫小字 <p>、`<p className="font-medium">Field Height</p>`、
 * 「<code font-medium>rounded-xs</code> + 說明」的標題列)—— 不是 h1–h6,但在頁面上就是段落 / 區塊的標題。
 * 有框的盒子(border / rounded / bg / shadow)是範例本身,不往裡看。
 */
function labelLike(sf, el, depth = 0) {
  if (!el || depth > 3 || !isJsx(el)) return false
  const t = tagName(sf, el)
  if (!/^(?:p|span|code|strong|div)$/.test(t)) return false
  const bases = classInfo(el).tokens.map(utilityBase)
  if (bases.some((b) => /^(?:border|rounded|shadow)(?:-|$)|^bg-/.test(b))) return false
  if (bases.includes('uppercase') || bases.some((b) => /^text-h[1-6]$/.test(b))) return true
  if (isSideBySide(el)) return labelLike(sf, firstChild(sf, el), depth + 1)
  if (bases.some((b) => /^font-(?:medium|semibold|bold)$/.test(b))) {
    // 一行字:子節點只有文字 / 行內元素(沒有區塊)
    const kids = ts.isJsxElement(el) ? flattenNodes(sf, el.children) : []
    return kids.every((k) => isJsx(k) && /^(?:code|strong|span|em|b)$/.test(tagName(sf, k)))
  }
  return false
}

/** Tokens / Patterns 文件頁用的結構判斷:同 leadingHeading,另把 labelLike 的一行字當標題 */
function leadingHeadingOrLabel(sf, node, ctx, depth = 0) {
  if (!node || depth > 8) return null
  if (isFragment(sf, node)) return leadingHeadingOrLabel(sf, firstChild(sf, node), ctx, depth + 1)
  if (!isJsx(node)) return null
  const t = tagName(sf, node)
  if (HEADING.test(t)) return t
  if (/^[A-Z]/.test(t) || t.includes('.')) {
    if (ctx.isTutorialTag(t)) return null
    const r = ctx.isStackHelper(t) ? (ts.isJsxElement(node) && !isSideBySideHelper(sf, node) ? firstChild(sf, node) : null) : resolveLocal(sf, t, node)
    return r ? leadingHeadingOrLabel(sf, r, ctx, depth + 1) : null
  }
  // 單獨一行的標題樣式字(token 表的分組列,後面接的是同一張表的列)不算;「區塊以它開頭」才是手刻段落
  if (depth > 0 && labelLike(sf, node)) return `${t}(標題樣式的一行字)`
  if (!ts.isJsxElement(node) || isSideBySide(node)) return null
  if (classInfo(node).tokens.map(utilityBase).some((b) => /^(?:border|rounded|shadow)(?:-|$)|^bg-/.test(b))) return null
  return leadingHeadingOrLabel(sf, firstChild(sf, node), ctx, depth + 1)
}

/** 同 stackedHeadingBlocks,但「標題」含 labelLike(Tokens / Patterns 文件頁的手刻段落清單) */
function stackedLabelBlocks(sf, node, ctx, depth = 0) {
  if (!node || depth > 8) return null
  let stacked
  if (isJsx(node) && (/^[A-Z]/.test(tagName(sf, node)) || tagName(sf, node).includes('.'))) {
    const t = tagName(sf, node)
    if (ctx.isTutorialTag(t)) return null
    if (!ctx.isStackHelper(t)) {
      const r = resolveLocal(sf, t, node)
      return r ? stackedLabelBlocks(sf, r, ctx, depth + 1) : null
    }
    stacked = !isSideBySideHelper(sf, node)
  } else stacked = ts.isJsxElement(node) && !isFragment(sf, node) && !isSideBySide(node)
  if (!(ts.isJsxElement(node) || ts.isJsxFragment(node))) return null
  const kids = flatChildren(sf, node)
  if (stacked && kids.filter((k) => leadingHeadingOrLabel(sf, k, ctx)).length >= 2) return node
  for (const k of kids) { const r = stackedLabelBlocks(sf, k, ctx, depth + 1); if (r) return r }
  return null
}

/**
 * 檢查一個教學頁檔。
 * @param {string} file  相對 repo 根的路徑(只用來決定範圍與印訊息)
 * @param {string} text  檔案內容
 */
export function checkTutorialFile(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const principles = file.endsWith('.principles.stories.tsx')
  // Patterns 文件頁:用到共用元件的才是教學頁(R2–R6 全收);其餘 Patterns 頁(anatomy 總覽、chrome header 範例)只收「自抄教學框」
  const teaching = principles || /from '@\/design-system\/stories-helpers\/examples\/tutorial-page'/.test(text)
  // Tokens / Patterns 文件頁(2026-10-20 T7 甲):段落一律 TutorialSection —— 不論有沒有 import 共用元件,手寫段落 / 標題清單都紅
  const docPage = /^packages\/design-system\/src\/(?:tokens|patterns)\//.test(file) && file.endsWith('.stories.tsx')
  const hits = []
  const ruleNames = tutorialRuleNames(sf)
  const isTutorialTag = (t) => t === 'TutorialPage' || SECTION_TAGS.has(t) || ruleNames.has(t)
  // 範例排版小幫手(example-captions.tsx 的 ExampleGroup / CaptionedExamples):只是把子節點直排,裡面的手寫標題照樣算
  const stackHelpers = new Set()
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !/\/stories-helpers\/examples\/example-captions$/.test(st.moduleSpecifier.text)) continue
    const nb = st.importClause?.namedBindings
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) stackHelpers.add(el.name.text)
  }
  const ctx = { isTutorialTag, isStackHelper: (t) => stackHelpers.has(t) }
  const isTutorialRule = (n) => isJsx(n) && ruleNames.has(tagName(sf, n))
  const isTutorialSection = (n) => isJsx(n) && SECTION_TAGS.has(tagName(sf, n))
  const isTutorialPage = (n) => isJsx(n) && tagName(sf, n) === 'TutorialPage'
  let usesPage = false

  // (R2) 自抄教學框 —— 看結構不看名字:module 層的小元件,回傳的根節點以手寫標題開頭(= 手刻的規則 / 段落外框);
  //      教學頁裡連「根節點本身就是手寫標題」的標題小元件也算(規則 / 段落標題只能由共用元件畫)
  //      export 的函式是 story(CSF2),不是小元件:教學頁照查(設計原則頁另由 R1 要求根節點是 TutorialPage);
  //      其餘 Patterns 文件頁(anatomy 總覽、chrome header 範例)的 story 本身就是那一頁的內容,只查它自抄的小元件
  for (const c of moduleFunctions(sf)) {
    if (c.exported && !teaching) continue
    const root = fnRoot(c.fn)
    if (!root) continue
    const what = c.exported ? `story ${c.name} 自己手刻教學框` : `自定 ${c.name} 教學框`
    const rootTag = isJsx(root) ? tagName(sf, root) : null
    if (rootTag && HEADING.test(rootTag)) {
      if (teaching) hits.push(hit('R2', file, sf, c.decl, `自定標題小元件 ${c.name}(根節點就是 <${rootTag}>)—— 段落 / 規則標題只能由 TutorialSection / TutorialRule 畫`))
      continue
    }
    const lead = leadingHeading(sf, root, ctx)
    if (lead) hits.push(hit('R2', file, sf, c.decl, `${what}(回傳的區塊以手寫標題 <${lead}> 開頭)—— 改用 stories-helpers/examples/tutorial-page.tsx(TutorialSection / createTutorialRule)`))
    // (R10) 自定說明元件(2026-10-20 T6:53 頁各抄一份 Label、字色分岔)—— 根節點是 caption / footnote 字級的一行字
    if (teaching && !c.exported && rootTag && /^(?:p|span|div)$/.test(rootTag) && classInfo(root).tokens.map(utilityBase).some((b) => /^text-(?:caption|footnote)$/.test(b))) {
      hits.push(hit('R10', file, sf, c.decl, `自定說明元件 ${c.name}(根節點 <${rootTag}> 是 caption / footnote 字級)—— 範例的說明一律 ExampleCaption(stories-helpers/examples/example-captions.tsx)`))
    }
  }

  const walk = (n) => {
    // (R6) createTutorialRule 不在 module 層
    if (ts.isCallExpression(n) && n.expression.getText(sf) === 'createTutorialRule') {
      const decl = n.parent
      const atModule = ts.isVariableDeclaration(decl) && decl.initializer === n && ts.isVariableDeclarationList(decl.parent) && ts.isVariableStatement(decl.parent.parent) && ts.isSourceFile(decl.parent.parent.parent)
      if (!atModule) hits.push(hit('R6', file, sf, n, 'createTutorialRule(…) 不在 module 層 —— 寫在 render / 函式裡每次都會產生新元件(story-rules.md「元件一律定義在 module 層」)'))
      // (R10) 各頁自帶說明元件 / 說明字色的舊選項(2026-10-20 T6 收掉:caption → examples: true + ExampleCaption;noteTone → 一律 fg-muted)
      const opts = unwrap(n.arguments[0])
      if (opts && ts.isObjectLiteralExpression(opts)) for (const pr of opts.properties) {
        const key = pr.name?.getText(sf)
        if (key === 'caption' || key === 'noteTone') hits.push(hit('R10', file, sf, pr, `createTutorialRule 的 ${key} 選項 —— ${key === 'caption' ? '說明元件只有 ExampleCaption 一份,範例區用 examples: true' : '規則說明一律 text-fg-muted(color.spec.md caption 列),不再逐頁選字色'}`))
      }
    }
    if (isJsx(n)) {
      const tag = tagName(sf, n)
      if (teaching) {
        // (R10) 連結 / 清單 / 對錯記號只有一種寫法(2026-10-20 T6 / T3 / T5)
        if (tag === 'LinkTo') hits.push(hit('R10', file, sf, n, '手寫 <LinkTo> + 自己的連結字色 —— 教學頁的 story 連結一律 StoryLink(tutorial-page.tsx)'))
        if ((tag === 'ul' || tag === 'ol') && !classInfo(n).tokens.map(utilityBase).some((b) => LIST_LAYOUT.test(b))) hits.push(hit('R10', file, sf, n, `手寫 <${tag}> 清單 —— 教學頁的說明清單一律 TutorialList(圓點 + 縮排 + 列距只住在 tutorial-page.tsx);排成 flex / grid 的範例清單不算`))
        const lead = leadingText(n)
        if (tag === 'li' && VERDICT.test(lead)) hits.push(hit('R10', file, sf, n, `清單項以對錯記號開頭(「${lead.slice(0, 12)}…」)—— 對錯判斷寫在規則標題:每條改成一則 TutorialRule(title「❌ …」/「✅ …」)`))
        if (HEADING.test(tag) && VERDICT.test(lead) && !inHeaderSlot(sf, n)) hits.push(hit('R10', file, sf, n, `手寫的對錯標題 <${tag}>「${lead.slice(0, 12)}…」—— 對錯判斷寫在 TutorialRule 的標題,範例的對錯寫在 ExampleCaption`))
        // (R10) 範例維持自然寬度只有一個機制:createTutorialRule({ naturalWidth })(T15:32 處逐顆寫 self-start)
        if (classInfo(n).tokens.map(utilityBase).includes('self-start')) {
          // 只看「範例區那一層」:往上走到規則之前沒有經過任何手寫容器(div 等)—— 中間只隔著 Dialog / Trigger 這類元件包裝
          //(範例本身裡面的版面,例如藍圖裡 inline-flex 的 self-start,是範例自己的幾何,不算)
          for (let p = n.parent; p && !ts.isSourceFile(p); p = p.parent) {
            if (!ts.isJsxElement(p)) continue
            const pt = tagName(sf, p)
            if (ruleNames.has(pt)) { hits.push(hit('R10', file, sf, n, `規則範例裡逐顆寫 self-start —— 範例維持自然寬度由 createTutorialRule({ naturalWidth: true }) 一次給(整頁都是觸發鈕就整頁一個工廠,混合的頁另開一個 TriggerRule 工廠)`)); break }
            if (/^[a-z]/.test(pt)) break
          }
        }
        if (tag === 'ExampleCaption' && BAD_MARK.test(lead.replace(CAPTION_ARROW, ''))) hits.push(hit('R10', file, sf, n, `說明用了另一套對錯記號「${lead.slice(0, 6)}」—— 對錯記號只用 ✅ / ❌`))
        if (ruleNames.has(tag)) {
          const tl = leadingText(attrInit(n, 'title'))
          if (BAD_MARK.test(tl)) hits.push(hit('R10', file, sf, n, `規則標題用了另一套對錯記號「${tl.slice(0, 6)}」—— 對錯記號只用 ✅ / ❌`))
          // (R11) 範例區裡放空元素(2026-10-20 T13:Chart 那則規則只放一個 <div />,畫出一段看不見的範例區,規則之間多出 tight 空白)
          for (const c of flatChildren(sf, n)) {
            if (ts.isJsxSelfClosingElement(c) && /^[a-z]/.test(tagName(sf, c)) && attrs(c).length === 0) hits.push(hit('R11', file, sf, c, `規則的範例區只放了空的 <${tagName(sf, c)} /> —— 畫不出任何東西卻佔一段範例區(規則之間不再是 loose × 2);沒有範例就不給 children`))
          }
        }
      }
      // (R10,T9)手刻的工具列 / 標題列:橫向置中的一列寫死 px 高度 —— 高度與標題字由 ChromeHeader 擁有(--chrome-header-height,
      //  header-canonical.spec.md 決策表「固定在版面上的工具列 → ChromeHeader」;2026-10-20 前 Action Bar 的 ToolbarFrame 兩種密度都 52px)
      if ((teaching || docPage) && /^[a-z]/.test(tag)) {
        const bases = classInfo(n).tokens.map(utilityBase)
        if (bases.some((b) => /^(?:inline-)?flex$/.test(b)) && bases.includes('items-center') && bases.some((b) => /^(?:min-)?h-\[\d+(?:\.\d+)?px\]$/.test(b))) {
          hits.push(hit('R10', file, sf, n, `手刻的工具列 / 標題列(橫向一列寫死 ${bases.find((b) => /h-\[/.test(b))})—— 工具列示範框用 ChromeHeader(高度跟 --chrome-header-height、標題 text-body-lg font-medium)`))
        }
      }
      // (R9) 「使用指引」的三段只住在 UsageGuidance;別處手寫同名段落 = 第二份段名
      if (principles && tag === 'UsageSection' && enclosingExport(n) !== 'UsageGuidance') hits.push(hit('R9', file, sf, n, `UsageSection 用在 ${enclosingExport(n) ?? '(story 以外)'} —— 何時用 / 何時不用 / 和相近元件怎麼選 這三段只屬於「使用指引」(UsageGuidance)`))
      if (teaching && tag === 'TutorialSection' && USAGE_TITLE_LIKE.test(leadingText(attrInit(n, 'title')))) hits.push(hit('R9', file, sf, n, `手寫段名「${leadingText(attrInit(n, 'title'))}」—— 使用指引的三段改用 <UsageSection kind>(段名只住在 tutorial-page.tsx)`))
      if (tag === 'TutorialPage') {
        usesPage = true
        // (R5) 頁根的 className / style 不得帶間距(variant 前綴也算:[&>*+*]:mt-8、*:mb-8)
        const own = ownSpacing(n, SPACING_UTILITY, STYLE_PAGE_SPACING)
        if (own.length) hits.push(hit('R5', file, sf, n, `TutorialPage 帶間距 ${own.join(' ')} —— 頁裡的間距由共用元件擁有`))
        // (R5) 字級 / 字色也由共用元件擁有(2026-10-20 T2:TutorialPage 自己就是 text-body)
        const typo = classInfo(n).tokens.filter((t) => /^text-/.test(utilityBase(t)))
        if (typo.length) hits.push(hit('R5', file, sf, n, `TutorialPage 自帶字級 / 字色 ${typo.map((t) => `\`${t}\``).join(' ')} —— 內文字級由共用元件擁有(text-body,typography.spec.md「Token 表」)`))
        // (R13) 頁根不收 className / style / 展開(2026-11-05 BA-tutorial-width):整頁寬度由共用元件擁有,各頁不自訂;
        // 寬度寫成什麼形狀都一樣(字面值、cn(…)、style、{...props}),讀得到讀不到都不放行
        const pageOwn = attrs(n).filter((p) => ts.isJsxSpreadAttribute(p) || (ts.isJsxAttribute(p) && ['className', 'style'].includes(p.name.getText())))
        if (pageOwn.length) hits.push(hit('R13', file, sf, n, `TutorialPage 帶 ${pageOwn.map((p) => p.getText().replace(/\s+/g, ' ').slice(0, 60)).join(' ')} —— 整頁寬度由共用教學頁元件擁有、各頁不自訂;範例區要限寬用 createTutorialRule({ examplesClassName }),規則外的表格 / 示範塊寫在自己的容器上`))
      }
      // (R2) 手寫 h2 / section(chrome / 浮層標題槽裡的 <h2> 是範例的產品標題,不算)
      if ((teaching || docPage) && (tag === 'h2' || tag === 'section') && !inHeaderSlot(sf, n)) hits.push(hit('R2', file, sf, n, `手寫 <${tag}> —— ${teaching ? '教學頁' : 'Tokens / Patterns 文件頁'}的段落外框只能來自 TutorialSection`))
      // (R4) 段落 / 頁的直接子層
      if (tag === 'TutorialPage' || SECTION_TAGS.has(tag)) {
        for (const c of flatChildren(sf, n)) {
          if (!isJsx(c)) continue
          const ct = tagName(sf, c)
          if (isTutorialTag(ct)) continue
          const intrinsic = /^[a-z]/.test(ct)
          // 範例排版小幫手(ExampleGroup 等)本身沒有框,跟手寫元素一樣看待;同檔小元件看它回傳的根節點;其餘元件是範例
          const frameless = (intrinsic && !isFramed(c)) || ctx.isStackHelper(ct)
          // 塊自己帶間距 = 在共用元件的塊距(loose × 2)上再手寫一段:
          //   手寫元素 / 排版小幫手 → 上下 margin / 上下 padding / 撐高度的空塊(h / min-h / size)/ 同義的 style;
          //   元件 → 只看 margin(padding / 高度在它自己的框內)
          const own = frameless ? ownSpacing(c, isEmptyEl(c) ? BLOCK_SPACING : BLOCK_PAD_MARGIN, STYLE_BLOCK_SPACING) : ownSpacing(c, BLOCK_MARGIN, STYLE_MARGIN)
          // 同檔小元件:真正放進頁裡的是它回傳的根節點
          const resolved = frameless ? c : resolveLocal(sf, ct, c)
          if (!frameless && resolved && isJsx(resolved) && /^[a-z]/.test(tagName(sf, resolved))) {
            for (const x of ownSpacing(resolved, BLOCK_SPACING, STYLE_BLOCK_SPACING)) own.push(`${x}(${ct} 回傳的 <${tagName(sf, resolved)}>,:${lineOf(sf, resolved)})`)
          }
          if (own.length) hits.push(hit('R4', file, sf, c, `<${tag}> 裡的 <${ct}> 自帶間距 ${own.join(' ')} —— 頁 / 段落裡塊與塊的間距由共用元件給(loose × 2),塊本身不留 margin / padding / 空白塊`))
          // 手寫標題:直接放標題、以標題開頭的區塊、區塊裡疊了 ≥ 2 個以標題開頭的塊 —— 都是手刻的段落 / 規則
          if (!resolved) continue
          const via = frameless ? '' : `(${ct} 回傳的 <${isJsx(resolved) ? tagName(sf, resolved) : '>'}>)`
          if (isJsx(resolved) && HEADING.test(tagName(sf, resolved))) { hits.push(hit('R4', file, sf, c, `<${tag}> 裡直接放手寫標題 <${tagName(sf, resolved)}>${via} —— 段落用 TutorialSection、規則用 TutorialRule`)); continue }
          const lead = leadingHeading(sf, resolved, ctx)
          if (lead) { hits.push(hit('R4', file, sf, c, `<${tag}> 裡的 <${ct}>${via} 以手寫標題 <${lead}> 開頭 = 手刻的段落 / 規則外框 —— 改用 TutorialSection / TutorialRule`)); continue }
          const stack = stackedHeadingBlocks(sf, resolved, ctx)
          if (stack) { hits.push(hit('R4', file, sf, c, `<${tag}> 裡的 <${ct}>${via} 在 :${lineOf(sf, stack)} 疊了 ≥ 2 塊以手寫標題開頭的區塊 = 手刻的規則(間距由那個容器手寫)—— 每則改成 TutorialRule;左右並排比較用多欄 grid`)); continue }
          // (R4,2026-10-20 T8)「標題樣式的一行字」當標題(span / p 加半粗體、大寫小字):同樣是手刻的規則 / 段落外框
          const labelLead = leadingHeadingOrLabel(sf, resolved, ctx)
          if (labelLead) { hits.push(hit('R4', file, sf, c, `<${tag}> 裡的 <${ct}>${via} 以標題樣式的一行字 <${labelLead}> 開頭 = 手刻的段落 / 規則外框 —— 改用 TutorialSection / TutorialRule(標題一律 h1–h6,typography.spec.md「文件樣式」)`)); continue }
          const labelStack = stackedLabelBlocks(sf, resolved, ctx)
          if (labelStack) hits.push(hit('R4', file, sf, c, `<${tag}> 裡的 <${ct}>${via} 在 :${lineOf(sf, labelStack)} 疊了 ≥ 2 塊以標題樣式的一行字開頭的區塊 = 手刻的規則 —— 每則改成 TutorialRule`))
        }
      }
      // (R3) 規則 / 段落的父層
      if (isTutorialRule(n) || isTutorialSection(n)) {
        let p = n.parent
        let parentEl = null
        while (p) {
          if (ts.isJsxElement(p) && !isFragment(sf, p)) { parentEl = p; break }
          if (ts.isSourceFile(p)) break
          // 跨過函式邊界(例:.map 的 callback)仍往上找;跨過 render 函式本身(story 根節點)就停
          if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p) || ts.isFunctionDeclaration(p)) && !ts.isCallExpression(p.parent)) break
          p = p.parent
        }
        const what = tagName(sf, n)
        const okParents = isTutorialSection(n) ? ['TutorialPage'] : ['TutorialPage', ...SECTION_TAGS]
        const parentTag = parentEl ? tagName(sf, parentEl) : null
        if (!parentTag || !okParents.includes(parentTag)) {
          hits.push(hit('R3', file, sf, n, `<${what}> ${parentTag ? `被 <${parentTag}> 包著` : '不在 TutorialPage 裡'} —— 規則 / 段落之間的間距必須由 ${okParents.join(' / ')} 給(loose × 2),不得由別的容器手寫`))
        }
      }
    }
    ts.forEachChild(n, walk)
  }
  walk(sf)

  // (R12) Tokens / Patterns 文件頁:story 本身疊了 ≥ 2 塊以標題(或標題樣式的一行字)開頭的區塊 = 手刻的段落清單(2026-10-20 T7 甲)
  if (docPage) {
    const labelCtx = { ...ctx }
    for (const story of storyRoots(sf)) {
      if (!story.root || isTutorialPage(story.root)) continue
      const stack = stackedLabelBlocks(sf, story.root, labelCtx)
      if (stack) hits.push(hit('R12', file, sf, stack, `story ${story.name} 在這裡疊了 ≥ 2 塊以標題開頭的區塊(含大寫小字 / 半粗體的一行字當標題)= 手刻的段落 —— Tokens / Patterns 文件頁的段落一律 TutorialPage + TutorialSection(段落之間 loose × 2、h2 + 淺分隔線;category-templates.md「教學框的間距與標題」)`))
    }
  }

  if (principles) {
    // (R9) 使用指引的骨架(2026-10-20 T4 甲):name「使用指引」、TutorialPage 底下依序剛好三段 UsageSection when / whenNot / siblings
    const stories = storyRoots(sf)
    const ug = stories.find((x) => x.name === 'UsageGuidance')
    if (!ug) {
      const dims = new Set(stories.map((x) => x.name).filter((nm) => LEGACY_SPLIT.test(nm)).map((nm) => (nm.startsWith('Vs') ? 'Vs' : nm)))
      if (dims.size < 2) hits.push({ rule: 'R9', file, line: 1, message: '設計原則頁沒有「使用指引」(UsageGuidance),也不是被接受的舊 split style(WhenToUse / WhenNotToUse / Vs*Rule / ContentGuidelines 至少兩種;category-templates.md「Legacy aliases 接受」)' })
    } else {
      const decl = ug.node.parent && ts.isObjectLiteralExpression(ug.node.parent) ? ug.node.parent : null
      const nameProp = decl?.properties.find((pr) => ts.isPropertyAssignment(pr) && pr.name.getText(sf) === 'name')
      const nm = nameProp && ts.isStringLiteral(nameProp.initializer) ? nameProp.initializer.text : null
      if (nm !== '使用指引') hits.push(hit('R9', file, sf, nameProp ?? ug.node, `UsageGuidance 的 story 名稱是「${nm ?? '(沒寫)'}」—— 一律「使用指引」`))
      let root = ug.root
      for (let d = 0; root && isJsx(root) && !isTutorialPage(root) && d < 3; d++) { const t = tagName(sf, root); if (!/^[A-Z]/.test(t)) break; root = resolveLocal(sf, t, root) }
      if (root && isTutorialPage(root)) {
        const kids = flatChildren(sf, root).filter((k) => isJsx(k))
        const got = kids.map((k) => (tagName(sf, k) === 'UsageSection' ? leadingText(attrInit(k, 'kind')) || '?' : `<${tagName(sf, k)}>`))
        if (got.join(',') !== USAGE_KINDS.join(',')) hits.push(hit('R9', file, sf, root, `使用指引的骨架是 [${got.join(', ')}] —— 必須依序剛好三段 <UsageSection kind="when" / "whenNot" / "siblings">(何時用 / 何時不用 / 和相近元件怎麼選;tutorial-page.tsx USAGE_SECTION_TITLES)`))
      }
    }
    if (!usesPage) hits.push({ rule: 'R1', file, line: 1, message: '設計原則頁沒有用 TutorialPage —— 教學頁一律由 stories-helpers/examples/tutorial-page.tsx 組成' })
    for (const story of storyRoots(sf)) {
      let root = story.root
      let depth = 0
      while (root && isJsx(root) && !isTutorialPage(root) && depth < 3) {
        const t = tagName(sf, root)
        if (!/^[A-Z]/.test(t)) break
        const next = resolveLocal(sf, t, root)
        if (!next) break
        root = next; depth++
      }
      if (!root || !isTutorialPage(root)) {
        const where = story.root ?? story.node
        const desc = story.root && isJsx(story.root) ? `<${tagName(sf, story.root)}>` : story.root && ts.isJsxFragment(story.root) ? '<>' : '(不是 JSX)'
        hits.push(hit('R1', file, sf, where, `story ${story.name} 的根節點是 ${desc},不是 TutorialPage —— 教學頁每則 story 都由 TutorialPage 起頭(頁裡的塊距才有單一擁有者)`))
      }
    }
  }
  return hits
}

/** (R7) 表單按鈕列的上外距 —— 放行的只有這一個 class 本體,不帶 variant 前綴 */
const FORM_ACTION_TOP = 'mt-[calc(var(--layout-space-loose)*2)]'
/** 表單按鈕列 = <ButtonGroup>,或子層(去掉空白與空的 {})只有 <Button> 的容器 */
function isFormActionRow(sf, el) {
  if (tagName(sf, el) === 'ButtonGroup') return true
  if (!ts.isJsxElement(el)) return false
  const kids = el.children.filter((c) => !(ts.isJsxText(c) && !c.text.trim()) && !(ts.isJsxExpression(c) && !c.expression))
  return kids.length > 0 && kids.every((c) => isJsx(c) && tagName(sf, c) === 'Button')
}
/** (R7) 檢視頁左右兩欄、範例畫面上下幾塊的間距 —— 放行的只有這一個 class 本體,不帶 variant 前綴 */
const BLOCKS_GAP = 'gap-[calc(var(--layout-space-loose)*2)]'
/** 剛好兩欄:前一欄彈性(1fr / minmax(0,1fr))、後一欄固定 px */
const INSPECTOR_COLUMNS_RE = /^(?:[a-z0-9]+:)?grid-cols-\[(?:1fr|minmax\(0,1fr\))_\d+px\]$/
const isInspectorColumns = (words) => words.includes('grid') && words.some((w) => INSPECTOR_COLUMNS_RE.test(w))
/** 上下疊的幾塊:≥ 2 塊、每一塊都以自己的標題開頭、中間沒有散字 */
const isTitledBlocks = (sf, el, words) => {
  const kids = words.includes('flex') && words.includes('flex-col') ? flatChildren(sf, el) : []
  return kids.length >= 2 && kids.every((k) => leadingHeading(sf, k, NOT_TUTORIAL)) && !el.children.some((c) => ts.isJsxText(c) && c.text.trim())
}
const NOT_TUTORIAL = { isTutorialTag: (t) => /^(?:Tutorial|Usage)/.test(t), isStackHelper: () => false }
/** 放行範圍:LivePx 的 length(印成字,不排版);表單按鈕列的 className 是字面字串,且裡面每個含 loose × 2 的 class 都正好是 FORM_ACTION_TOP */
function looseTimesTwoAllowedRanges(file, text) {
  if (!file.endsWith('.tsx')) return []
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const ranges = []
  const livePx = sf.statements.some((s) => ts.isImportDeclaration(s) && /(?:^|\/)anatomy-utils$/.test(s.moduleSpecifier.text)
    && s.importClause?.namedBindings && ts.isNamedImports(s.importClause.namedBindings) && s.importClause.namedBindings.elements.some((e) => !e.propertyName && e.name.text === 'LivePx'))
  const walk = (n) => {
    if (livePx && isJsx(n) && tagName(sf, n) === 'LivePx') {
      const length = attrs(n).find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'length')?.initializer
      if (length && ts.isStringLiteral(length)) ranges.push([length.getStart(sf), length.end])
    }
    if (isJsx(n)) {
      const a = attrs(n).find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'className')
      if (a?.initializer && ts.isStringLiteral(a.initializer)) {
        const words = a.initializer.text.split(/\s+/)
        const hot = words.filter((t) => LOOSE_TIMES_TWO.test(t))
        const only = hot.length && isFormActionRow(sf, n) ? FORM_ACTION_TOP : isInspectorColumns(words) || isTitledBlocks(sf, n, words) ? BLOCKS_GAP : null
        if (hot.length && hot.every((t) => t === only)) ranges.push([a.initializer.getStart(sf), a.initializer.end])
      }
    }
    ts.forEachChild(n, walk)
  }
  walk(sf)
  return ranges
}

/** (R7) story 與 stories-helpers 不寫 loose × 2(放行三種:表單按鈕列的上外距、檢視頁左右兩欄、範例畫面裡各有標題的幾塊,見檔頭 R7) */
export function checkLooseTimesTwo(file, text) {
  if (!/\.stories\.tsx$/.test(file) && !file.includes('/stories-helpers/')) return [] // 產品原始碼:區塊 ↔ 區塊(section-gap-invariant 量)
  if (!LOOSE_TIMES_TWO.test(text)) return []
  const allowed = looseTimesTwoAllowedRanges(file, text)
  const lineStarts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1)
  const lineAt = (pos) => { let lo = 0; let hi = lineStarts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1 } return lo + 1 }
  const out = []
  const seen = new Set()
  const re = new RegExp(LOOSE_TIMES_TWO.source, 'g')
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (allowed.some(([s, e]) => m.index >= s && m.index < e)) continue
    const line = lineAt(m.index)
    if (seen.has(line)) continue
    seen.add(line)
    out.push({ rule: 'R7', file, line, message: '手寫「loose × 2」= 手寫段落 / 規則 / 範例堆疊間距 —— 改用 TutorialPage / TutorialSection / ExampleStack(stories-helpers/examples/tutorial-page.tsx),標題與段落的距離由文件樣式給;放行的只有檢視頁左右兩欄的欄距(grid + grid-cols-[1fr_320px] 這種兩欄樣板)、範例畫面裡上下疊的幾塊(flex flex-col,每一塊都以自己的標題開頭)與範例裡表單按鈕列(<ButtonGroup> 或只包 <Button> 的容器)字面 className 上的 mt-[calc(var(--layout-space-loose)*2)](layoutSpace.spec.md 規則 3,user 2026-11-10)' })
  }
  return out
}

/** 檔裡全部字串(含樣板字串的靜態段)拆成 class 字:[{ word, base, line }] */
// R16:中文句子中間換行。JSX 把同一段文字的換行收成一個空格,中文字之間與標點旁邊都不該有這個空格。
const CJK_LETTER = /[\u3400-\u9fff\uf900-\ufaff]/
const FULL_WIDTH_MARK = /[\u3000-\u303f\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65]/
const HALF_WIDTH_MARK = /[,;:.!?()…]/

/** 前一行最後一字與後一行第一字之間多出來的空格是不是錯的 */
export function straySpaceBetween(before, after) {
  if (FULL_WIDTH_MARK.test(before) || FULL_WIDTH_MARK.test(after)) return true
  if (CJK_LETTER.test(before)) return CJK_LETTER.test(after) || HALF_WIDTH_MARK.test(after)
  return CJK_LETTER.test(after) && HALF_WIDTH_MARK.test(before)
}

export function checkSentenceLineBreak(file, text) {
  if (!file.endsWith('.tsx') || !/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/.test(text)) return []
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const hits = []
  const visit = (n) => {
    if (ts.isJsxText(n) || (ts.isStringLiteral(n) && ts.isJsxAttribute(n.parent))) {
      const start = ts.isJsxText(n) ? n.pos : n.getStart(sf)
      const raw = text.slice(start, n.end)
      const first = sf.getLineAndCharacterOfPosition(start).line + 1
      let previous = ''
      raw.split('\n').forEach((part, i) => {
        const words = part.trim()
        if (!words) return
        if (previous && straySpaceBetween(previous.at(-1), words[0])) {
          hits.push({ rule: 'R16', file, line: first + i, message: `中文句子中間換行,畫面會多一個空格:「…${previous.slice(-8)}」⏎「${words.slice(0, 8)}…」→ 寫成同一行` })
        }
        previous = words
      })
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return hits
}

/** R17 看的欄位控件(範例檔常包一層 Live…;`.Range` 同一種) */
const FIELD_CONTROL = /^(?:Live)?(?:Input|Textarea|NumberInput|LinkInput|Select|Combobox|PeoplePicker|DatePicker|TimePicker|Slider|Rating|Switch|RadioGroup|CheckboxGroup|SegmentedControl)(?:\.?Range)?$/
const HAND_CAPTION_TAG = /^(?:p|span|div|label)$/
const HAND_CAPTION_CLASS = /^(?:text-caption|text-fg-muted|text-fg-secondary|document-caption)$/
/** 句子的標點;頓號、中點、斜線會出現在名稱裡,不算 */
const SENTENCE_MARK = /[。，；：？！]|[,;:?!](?:\s|$)|[\u3400-\u9fff][,;:?!]/

/** 一段 JSX 屬性值或子節點的字;`{變數}` 回傳「{變數}」,讓兩處用同一個變數時比得出來 */
function nameText(sf, n) {
  if (!n) return ''
  if (ts.isStringLiteralLike(n) || ts.isJsxText(n)) return n.text
  if (ts.isJsxExpression(n)) return n.expression ? (ts.isStringLiteralLike(n.expression) ? n.expression.text : `{${n.expression.getText(sf)}}`) : ''
  if (ts.isJsxElement(n) || ts.isJsxFragment(n)) return n.children.map((c) => nameText(sf, c)).join('')
  return ''
}
const bareName = (t) => t.replace(/[（(][^（）()]*[）)]/g, '').replace(/\s+/g, '')

export function checkCaptionAsFieldName(file, text) {
  if (!file.endsWith('.stories.tsx')) return []
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const hits = []
  const jsxChildren = (n) => (n.children ?? []).filter((c) => isJsx(c) || ts.isJsxFragment(c) || (ts.isJsxText(c) ? c.text.trim() : ts.isJsxExpression(c) && c.expression))
  const isCaption = (n) => {
    if (!ts.isJsxElement(n) || n.children.some(isJsx)) return false
    const tag = tagName(sf, n)
    if (tag === 'ExampleCaption') return true
    return HAND_CAPTION_TAG.test(tag) && nameText(sf, attrInit(n, 'className')).split(/\s+/).some((c) => HAND_CAPTION_CLASS.test(c))
  }
  /** 圖說後面第一個看到的東西是不是欄位控件(穿過 div 這類單純的容器;穿到別的元件就停) */
  const controlOf = (n, depth = 0) => {
    if (!n || depth > 4) return null
    if (isJsx(n) && FIELD_CONTROL.test(tagName(sf, n))) return n
    if (ts.isJsxFragment(n) || (ts.isJsxElement(n) && /^[a-z]/.test(tagName(sf, n)))) return controlOf(jsxChildren(n)[0], depth + 1)
    return null
  }
  const visit = (n) => {
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
      const kids = jsxChildren(n)
      kids.forEach((caption, i) => {
        if (!isCaption(caption)) return
        const control = controlOf(kids[i + 1])
        if (!control) return
        const said = nameText(sf, caption).trim()
        const bare = bareName(said)
        if (!bare || VERDICT.test(said) || SENTENCE_MARK.test(said.replace(/[（(][^（）()]*[）)]/g, ''))) return
        const label = bareName(nameText(sf, attrInit(control, 'aria-label')))
        const same = label.length > 1 && bare.length > 1 && (label.includes(bare) || bare.includes(label))
        const nameless = !label && !attrInit(control, 'aria-labelledby')
        if (same || nameless) hits.push(hit('R17', file, sf, caption, `圖說「${said}」緊接 <${tagName(sf, control)}>,${same ? '說的就是這個欄位的名稱' : '控件自己沒有名稱,讀者會把它當欄位名稱'} → 改用 <Field><FieldLabel>,補充規則放 <FieldDescription>`))
      })
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return hits
}

function classTokens(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out = []
  const walk = (n) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) for (const word of n.text.split(/\s+/).filter(Boolean)) out.push({ word, base: utilityBase(word), line: lineOf(sf, n) })
    ts.forEachChild(n, walk)
  }
  walk(sf)
  return out
}

const LEVELS = DOC_HEADING_LEVELS.map(String)

/** (R8) 共用元件的骨架:頁根、段落、標題級數、使用指引段名 */
export function checkHelper(text, headingText = '') {
  const out = []
  const r8 = (message, file = HELPER) => out.push({ rule: 'R8', file, line: 1, message })
  const sf = ts.createSourceFile(HELPER, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const importsHeading = sf.statements.some((st) => ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text === './section-heading')
  const headingSf = importsHeading && headingText ? ts.createSourceFile(HEADING_HELPER, headingText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX) : null
  const declsOf = (source) => {
    const decls = new Map()
    const v = (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) decls.set(n.name.text, unwrap(n.initializer)); ts.forEachChild(n, v) }
    if (source) v(source)
    return decls
  }
  const decls = declsOf(sf)
  const headingDecls = declsOf(headingSf)
  const idents = []
  const calls = []
  const v2 = (n) => {
    if (ts.isIdentifier(n)) idents.push(n.text)
    if (ts.isPropertyAccessExpression(n)) calls.push(n.getText(sf))
    ts.forEachChild(n, v2)
  }
  v2(sf)
  const rootOf = (name) => {
    const fn = sf.statements.find((st) => ts.isFunctionDeclaration(st) && st.name?.text === name)
    return fn ? fnRoot(fn) : null
  }
  const pageRoot = rootOf('TutorialPage')
  if (!pageRoot || classNameOf(pageRoot) !== 'document-flow') r8(`TutorialPage 的根節點不是只套 document-flow(現為「${pageRoot ? classNameOf(pageRoot) : '讀不到'}」)—— 塊與塊的距離由文件樣式給`)
  const sectionRoot = rootOf('TutorialSection')
  if (!sectionRoot || tagName(sf, sectionRoot) !== 'section' || !attrInit(sectionRoot, 'data-document-level') || !/<DocumentHeading\s+level=\{level\}/.test(sectionRoot.getText(sf))) r8('TutorialSection 不是「<section data-document-level> + 照級數的 DocumentHeading」—— 段落標題的級數與上方距離對不起來')
  const levels = headingDecls.get('HEADING_CLASS')
  const map = {}
  if (levels && ts.isObjectLiteralExpression(levels)) for (const pr of levels.properties) if (ts.isPropertyAssignment(pr) && ts.isStringLiteral(unwrap(pr.initializer))) map[pr.name.getText(headingSf)] = unwrap(pr.initializer).text
  if (LEVELS.some((n) => map[n] !== `document-h${n}`)) r8(`標題級數對不到同一級的樣式名(要 1–4 → document-h1–h4,現為 ${JSON.stringify(map)})`, HEADING_HELPER)
  const headingCode = headingSf ? headingSf.getText() : ''
  if (!headingCode.includes('const Tag = `h${level}`') || !/<Tag[^>]*HEADING_CLASS\[level\]/.test(headingCode)) r8('DocumentHeading 的標籤(h1–h4)與樣式名不是由同一個 level 決定 —— 標題階層與樣子會各走各的', HEADING_HELPER)
  if (!/<p[^>]*'document-text'/.test(headingCode)) r8('標題底下的說明(SectionDescription)不是 document-text', HEADING_HELPER)
  if ([...classTokens(HELPER, text), ...(headingSf ? classTokens(HEADING_HELPER, headingText) : [])].some((t) => t.word.includes('--layout-space-bottom'))) r8('共用元件用到 --layout-space-bottom —— 那是「結論留白:一塊 body 的最後一個 element(含按鈕)→ body 底」(layoutSpace.spec.md「規則 4」),段落之間不借它')
  const titles = decls.get('USAGE_SECTION_TITLES')
  const got = {}
  if (titles && ts.isObjectLiteralExpression(titles)) for (const pr of titles.properties) if (ts.isPropertyAssignment(pr) && ts.isStringLiteral(unwrap(pr.initializer))) got[pr.name.getText(sf)] = unwrap(pr.initializer).text
  if (JSON.stringify(got) !== JSON.stringify(USAGE_TITLES)) r8(`使用指引三段的段名不是 ${JSON.stringify(USAGE_TITLES)}(現為 ${JSON.stringify(got)};T4 甲,user 2026-10-20 核准)`)
  if (idents.includes('noteTone')) r8('共用元件又有 noteTone —— 規則說明的字色只有一種(文件樣式 document-text;2026-10-20 T6)')
  if (calls.some((c) => /(?:^|\.)Children\.count$/.test(c)) || !calls.some((c) => /(?:^|\.)Children\.toArray$/.test(c))) r8('判斷「有沒有範例」不是用 React.Children.toArray —— Children.count 把 null / false 也算成一個(react.dev Children.count),沒有範例時會多畫一段空的範例區(2026-10-20 T13)')
  return out
}

const TEXT_SIZE = /^text-(?:h[1-6]|body|body-lg|caption|footnote|xs|sm|base|lg|\d?xl)$|^text-\[(?:length:)?\d|^\[(?:font-size|line-height|letter-spacing):/
const TEXT_SETTING = /^-?(?:leading|tracking)-/
const TEXT_LOOK = /^font-(?!mono$)|^text-(?:fg-|foreground$|primary$|error$|\[(?:var|color))/
const OWN_GAP = /^-?(?:gap(?:-[xy])?|space-[xy]|[mp][trblxyse]?)-/
/** 範例彼此的距離是範例的排法(layoutSpace 規則 3),不是文件文字 */
const EXAMPLE_GAP = 'mt-[var(--layout-space-loose)]'
/** 把 Storybook 預設歸零的值與頁面底色 */
const RESET_VALUE = /^(?:0|none|normal|inherit|contents|var\(--canvas\))$/
const blankComments = (css) => maskComments(css, { kind: 'css' })
const lineAtOffset = (text, pos) => text.slice(0, pos).split('\n').length

/**
 * (R14) 文件樣式只有一份。
 * @param {{ documentCss: string | null, docsPageCss: string | null, specText: string | null, helpers: [string, string][], otherCss: [string, string][] }} input
 *   helpers = 共用小工具 [路徑, 原文];otherCss = DS 與 .storybook 裡其餘 CSS
 */
export function checkDocumentStyle({ documentCss, docsPageCss, specText, helpers, otherCss }) {
  const out = []
  const r14 = (file, line, message) => out.push({ rule: 'R14', file, line, message })
  if (documentCss === null) { r14(DOCUMENT_CSS, 1, '讀不到文件樣式的正本 stories-helpers/document.css —— 沒量到不是通過'); return out }
  const css = blankComments(documentCss)
  const names = new Set([...css.matchAll(/^@utility\s+(document-[\w-]+)/gm)].map((m) => m[1]))
  if (!names.size) r14(DOCUMENT_CSS, 1, 'stories-helpers/document.css 裡一個 `@utility document-*` 都沒有 —— 沒量到不是通過')
  // 正本自己的字面長度:只有最寬 760px 與格線 1px
  for (const m of css.matchAll(/(?<![\w.-])(\d*\.?\d+)(px|rem|em)\b/g)) {
    const lineText = css.slice(css.lastIndexOf('\n', m.index) + 1, css.indexOf('\n', m.index))
    if (m[0] === '1px' || /^\s*--document-measure:\s*760px;/.test(lineText)) continue
    r14(DOCUMENT_CSS, lineAtOffset(css, m.index), `寫死 ${m[0]} —— 文件樣式的長度由 DS 的字級 / 間距 token 推出,字面長度只有說明最寬 760px 與格線 1px`)
  }
  // 規格的對照表 = 正本的值
  const bodyOf = (name) => css.match(new RegExp(`^@utility ${name} \\{([\\s\\S]*?)^\\}`, 'm'))?.[1] ?? ''
  const specLines = (specText ?? '').split('\n')
  for (const { level: n, line, size, weight, factor } of documentHeadingSpec(specText)) {
    if (!size) { r14(TYPOGRAPHY_SPEC, line, `「文件樣式」對照表讀不到標題 ${n} 那一列(\`字級\` / \`粗細\` | 內文字級 × 倍數)—— 沒量到不是通過`); continue }
    const applied = (bodyOf(`document-h${n}`).match(/@apply ([^;]+);/)?.[1] ?? '').split(/\s+/)
    const cssFactor = bodyOf(`document-gap-h${n}`).match(/calc\(var\(--font-body-lg-size\) \* ([\d.]+)\)/)?.[1] ?? null
    if (!applied.includes(size) || !applied.includes(weight) || cssFactor !== factor) r14(TYPOGRAPHY_SPEC, line, `標題 ${n} 規格寫 ${size} / ${weight} / × ${factor},stories-helpers/document.css 是「${applied.join(' ')}」/ × ${cssFactor} —— 兩邊要一樣`)
  }
  const measure = css.match(/^\s*--document-measure:\s*(\d+)px;/m)?.[1]
  if (measure && !specLines.some((l) => l.includes(`**一行最寬 ${measure}**`))) r14(TYPOGRAPHY_SPEC, 1, `「文件樣式」沒有寫「**一行最寬 ${measure}**」(stories-helpers/document.css 的 --document-measure)—— 兩邊要同一個值`)
  // 別支 CSS 不得再定義一次
  for (const [file, text] of [...otherCss, ...(docsPageCss === null ? [] : [[DOCS_PAGE_CSS, docsPageCss]])]) {
    const clean = blankComments(text)
    for (const m of clean.matchAll(/@utility\s+document-[\w-]+|--document-[\w-]+\s*:/g)) r14(file, lineAtOffset(clean, m.index), `又定義了一次「${m[0].replace(/\s*:$/, '')}」—— 文件樣式只在 stories-helpers/document.css 定義`)
  }
  const used = []
  if (docsPageCss === null) r14(DOCS_PAGE_CSS, 1, '讀不到自動「文件」頁的 docs-page.css —— 沒量到不是通過')
  else {
    const clean = blankComments(docsPageCss)
    for (const m of clean.matchAll(/@apply\s+([^;}]+)/g)) for (const word of m[1].trim().split(/\s+/)) {
      const line = lineAtOffset(clean, m.index)
      if (/^document-/.test(word)) used.push([DOCS_PAGE_CSS, line, word])
      else r14(DOCS_PAGE_CSS, line, `@apply ${word} —— 自動文件頁只套 document-* 樣式名,樣子寫進 stories-helpers/document.css`)
    }
    for (const m of clean.matchAll(/(?:^|[;{])\s*([a-z-]+)\s*:\s*([^;{}]+);/gm)) {
      if (RESET_VALUE.test(m[2].trim())) continue
      r14(DOCS_PAGE_CSS, lineAtOffset(clean, m.index + m[0].indexOf(m[1])), `${m[1]}: ${m[2].trim()} —— 自動文件頁除了把 Storybook 預設歸零,不寫任何值;樣子寫進 stories-helpers/document.css`)
    }
  }
  for (const [file, text] of helpers) {
    const strict = STYLE_HELPERS.includes(file)
    for (const { word, base, line } of classTokens(file, text)) {
      const look = TEXT_SIZE.test(base) || TEXT_SETTING.test(base) ? '字級 / 行高 / 字距' : TEXT_LOOK.test(base) ? '粗細 / 顏色' : strict && OWN_GAP.test(base) && base !== EXAMPLE_GAP ? '間距' : null
      if (look) r14(file, line, `共用小工具自己寫了${look}「${word}」—— 只套 document-* 樣式名,值寫進 stories-helpers/document.css`)
      if (/^document-[a-z][\w-]*$/.test(base)) used.push([file, line, base])
    }
  }
  for (const [file, line, name] of used) if (!names.has(name)) r14(file, line, `用了不存在的樣式名「${name}」(stories-helpers/document.css 沒有這個 @utility)—— 畫面不會報錯,只會沒有樣式`)
  return out
}

function walkFiles(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) { if (name !== 'node_modules') walkFiles(p, acc) } else acc.push(p)
  }
  return acc
}

/** 最外層(括號與方括號以外)切開;keep = 留下分隔的組合符 */
function splitTop(sel, isSep) {
  const parts = [{ text: '', before: '' }]
  let depth = 0
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i]
    if (c === '\\') { parts.at(-1).text += c + (sel[++i] ?? ''); continue }
    if (c === '(' || c === '[') depth++
    if (c === ')' || c === ']') depth--
    if (depth === 0 && isSep(c)) parts.push({ text: '', before: c })
    else parts.at(-1).text += c
  }
  return parts
}
const selectorList = (sel) => splitTop(sel, (c) => c === ',').map((p) => p.text.trim()).filter(Boolean)
/** 一段選擇器最外層(括號以外)有沒有 class / id / 屬性 */
const hasIdentity = (compound) => {
  let depth = 0
  for (let i = 0; i < compound.length; i++) {
    const c = compound[i]
    if (c === '\\') { i++; continue }
    if (c === '(') depth++
    else if (c === ')') depth--
    else if (depth === 0 && (c === '.' || c === '#' || c === '[')) return true
  }
  return false
}
/** (R15) 這一條選擇器會不會拿每一個節點來比兄弟或第幾個 */
export function comparesEveryNode(selector) {
  return selectorList(selector).some((one) => {
    const parts = splitTop(one.replace(/\s*([>+~])\s*/g, '$1').trim(), (c) => /[>+~\s]/.test(c))
    const subject = parts.at(-1)
    // 主體只有一個 :is() / :where():看它裡面
    const wrapped = subject.text.match(/^:(?:is|where)\((.*)\)$/s)
    const ancestorNamed = parts.some((p, i) => i < parts.length - 1 && !/[+~]/.test(parts[i + 1].before) && hasIdentity(p.text))
    if (ancestorNamed) return false
    if (wrapped && !/[+~]/.test(subject.before)) return comparesEveryNode(wrapped[1])
    if (wrapped && selectorList(wrapped[1]).every((s) => hasIdentity(s))) return false
    if (hasIdentity(subject.text)) return false
    const tag = subject.text.match(/^[a-zA-Z][\w-]*/)?.[0].toLowerCase()
    if (tag && !['div', 'span'].includes(tag)) return false
    return /[+~]/.test(subject.before) || /:nth-(?:last-)?(?:child|of-type)\(/.test(subject.text)
  })
}
/** (R15) @param {[string, string][]} cssFiles [路徑, 原文];@param {[string, string][]} sources 寫 class 的檔 */
export function checkEveryNodeSelectors(cssFiles, sources) {
  const out = []
  let rules = 0
  for (const [file, text] of cssFiles) {
    const full = (rule) => {
      let up = rule.parent
      while (up && up.type === 'atrule' && up.name !== 'utility') up = up.parent
      const outer = !up || up.type === 'root' ? null : up.type === 'atrule' ? [`.${up.params.trim()}`] : full(up)
      const own = selectorList(rule.selector)
      return outer ? outer.flatMap((o) => own.map((s) => (s.includes('&') ? s.replaceAll('&', o) : `${o} ${s}`))) : own
    }
    postcss.parse(text, { from: file }).walkRules((rule) => {
      if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return
      rules++
      for (const sel of full(rule)) if (comparesEveryNode(sel)) out.push({ rule: 'R15', file, line: rule.source.start.line, message: `「${sel}」會拿頁面上每一個節點來比兄弟或第幾個 —— 表格捲動時每掛上一批新列,整張表的樣式都要重算;主體寫出 class 或屬性,或前面加上祖先的 class(例:.x > * + *)` })
    })
  }
  if (!rules) out.push({ rule: 'R15', file: DOCUMENT_CSS, line: 1, message: 'DS 與 Storybook 的 CSS 讀到 0 條規則 —— 沒量到不是通過' })
  for (const [file, text] of sources) for (const m of text.matchAll(/\[&_?[+~]_?(?:\*|div|span|:[^\]\s]*)?\]:/g)) out.push({ rule: 'R15', file, line: lineAtOffset(text, m.index), message: `class「${m[0]}」編出來的主體沒有 class 可以先篩,會拿頁面上每一個節點來比 —— 間距寫在自己身上或寫在容器上` })
  return out
}

const readOrNull = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : null)
/** (R14) 要看的檔:正本、自動文件頁、小工具,與 DS / .storybook 其餘 CSS */
export function readDocumentStyle(root, all) {
  const helpers = [...STYLE_HELPERS, ...LAYOUT_HELPERS].map((f) => {
    const text = readOrNull(join(root, f))
    if (text === null) throw new InstrumentError(`讀不到共用小工具 ${f} —— 沒量到不是通過`)
    return [f, text]
  })
  const storybookDir = join(root, '.storybook')
  const css = [...all.filter((f) => f.endsWith('.css')), ...(existsSync(storybookDir) ? readdirSync(storybookDir).filter((f) => f.endsWith('.css')).map((f) => `.storybook/${f}`) : [])]
  return {
    documentCss: readOrNull(join(root, DOCUMENT_CSS)),
    docsPageCss: readOrNull(join(root, DOCS_PAGE_CSS)),
    specText: readOrNull(join(root, TYPOGRAPHY_SPEC)),
    helpers,
    otherCss: css.filter((f) => f !== DOCUMENT_CSS && f !== DOCS_PAGE_CSS).map((f) => [f, readFileSync(join(root, f), 'utf8')]),
  }
}

/** (R15) 要看的 CSS = 正本、自動文件頁與其餘;要看的 class = DS 全部 tsx / ts */
const styleSheets = ({ documentCss, docsPageCss, otherCss }) => [...(documentCss === null ? [] : [[DOCUMENT_CSS, documentCss]]), ...(docsPageCss === null ? [] : [[DOCS_PAGE_CSS, docsPageCss]]), ...otherCss]
const classSources = (root, all) => all.filter((f) => /\.tsx?$/.test(f)).map((f) => [f, readFileSync(join(root, f), 'utf8')])

export function scanTree(root) {
  const srcDir = join(root, SRC)
  if (!existsSync(srcDir)) throw new InstrumentError(`找不到 ${SRC}(--root=${root})`)
  const all = walkFiles(srcDir).map((p) => relative(root, p).split(sep).join('/'))
  const principles = all.filter((f) => f.endsWith('.principles.stories.tsx'))
  if (principles.length === 0) throw new InstrumentError('掃到 0 個設計原則頁 —— 儀器讀不到東西,不是通過')
  const patternPages = all.filter((f) => (f.startsWith(`${SRC}/patterns/`) || f.startsWith(`${SRC}/tokens/`)) && f.endsWith('.stories.tsx'))
  const hits = []
  for (const f of [...principles, ...patternPages]) hits.push(...checkTutorialFile(f, readFileSync(join(root, f), 'utf8')))
  for (const f of all.filter((x) => /\.(tsx?|css)$/.test(x))) {
    const text = readFileSync(join(root, f), 'utf8')
    hits.push(...checkLooseTimesTwo(f, text), ...checkSentenceLineBreak(f, text), ...checkCaptionAsFieldName(f, text))
  }
  const helperPath = join(root, HELPER)
  if (existsSync(helperPath)) {
    const helperText = readFileSync(helperPath, 'utf8')
    const headingPath = join(root, HEADING_HELPER)
    hits.push(...checkHelper(helperText, existsSync(headingPath) ? readFileSync(headingPath, 'utf8') : ''))
    const style = readDocumentStyle(root, all)
    hits.push(...checkDocumentStyle(style))
    hits.push(...checkEveryNodeSelectors(styleSheets(style), classSources(root, all)))
  } else hits.push({ rule: 'R8', file: HELPER, line: 1, message: '共用教學頁元件不存在' })
  return { hits, scanned: { principles: principles.length, patternPages: patternPages.length, files: all.length } }
}

// ═══════════════════════════════════════════════════════════════════════════
// --selftest
// ═══════════════════════════════════════════════════════════════════════════

const gitBlobId = (buf) => createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex')

/** c6c192a1 的真檔(本支閘上線前的最後一版),逐位元組 = 各自的 git blob。 */
export const BASE_FIXTURES = [
  {
    file: 'packages/design-system/src/components/Tabs/tabs.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/tabs.principles.c6c192a1.tsx.txt',
    blob: '9403d2052459bcd9db681fc5072ad2111c1fb1e4',
    // 自抄 Section(:23)/ Rule(:31)、Section 裡手寫的 <section>(:24)<h2>(:26)、整頁沒用共用元件(:1)、三則 story 根節點是 <div>(:52 :220 :270)
    expect: [['R2', 23], ['R2', 24], ['R2', 26], ['R2', 31], ['R1', 1], ['R1', 52], ['R1', 220], ['R1', 270]],
  },
  {
    file: 'packages/design-system/src/components/AgentPanel/agent-panel.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/agent-panel.principles.c6c192a1.tsx.txt',
    blob: '4b195bfc04dc651bf7135cc6e5831838b5b2bef6',
    // 整頁沒用共用元件(:1)、四個手寫 <section>(:15 :24 :34 :49)、根節點 <article>(:14)
    expect: [['R1', 1], ['R1', 14], ['R2', 15], ['R2', 24], ['R2', 34], ['R2', 49]],
  },
  // ── be2f1324(2026-10-20 教學頁稽核的基底,本輪修正前的最後一版)—— 新規則 R5 字級 / R9 / R10 / R11 / R12 與 Tokens 頁的 R2 ──
  {
    file: 'packages/design-system/src/components/AppShell/app-shell.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/app-shell.principles.stories.be2f1324.tsx.txt',
    blob: '69c1485a11099d709f26b11628f53d2876803d9e',
    // T4:story 名「使用準則」(:17)、五段手寫段落(:19)、手寫段名「何時用 AppShell」(:20);T3 手寫 <ul>(:22);T6 手寫 LinkTo(:25);
    // T5「❌ 禁:」清單項(舊版檔第 67 行);BA-tutorial-width:整頁寬 max-w-2xl(第 19、84 行)
    expect: [['R9', 17], ['R9', 19], ['R9', 20], ['R10', 22], ['R10', 25], ['R10', 67], ['R13', 19], ['R13', 84]],
  },
  {
    file: 'packages/design-system/src/components/Chart/chart.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/chart.principles.stories.be2f1324.tsx.txt',
    blob: '2f4df6b6048ae5005e7bd7384327cbb64f79e902',
    // T6:自抄 Label(:33)、caption + noteTone 選項(:41 兩筆);T13:範例區只放 <div />(:310)
    expect: [['R10', 33], ['R10', 41], ['R11', 310]],
  },
  {
    file: 'packages/design-system/src/components/FieldControlGroup/field-control-group.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/field-control-group.principles.stories.be2f1324.tsx.txt',
    blob: 'ef05873445f9b454ac39c5438b7b2f0a1edc95dc',
    // T4:story 名「使用準則」(:30)、骨架不是三段(:32)、手寫段名「何時用 ✓」(:33);T5:手寫的紅色對錯 <h3>(:53 :61);BA-tutorial-width:整頁寬 w-[640px](:32)
    expect: [['R9', 30], ['R9', 32], ['R9', 33], ['R10', 53], ['R10', 61], ['R13', 32]],
  },
  {
    file: 'packages/design-system/src/components/Command/command.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/command.principles.stories.be2f1324.tsx.txt',
    blob: 'a11c23c606ef4b2a9bc8b03368a3e0ffdc6fa283',
    // T4:使用指引沒有任何段落標題(段名只寫在 JSX 註解裡)(:25);BA-tutorial-width:整頁寬 max-w-prose(:66)
    expect: [['R9', 25], ['R13', 66]],
  },
  {
    file: 'packages/design-system/src/components/AccountMenu/account-menu.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/account-menu.principles.stories.be2f1324.tsx.txt',
    blob: '1011a11b697cabe7b2a7b0b06eccc07335e1c01a',
    // T2:頁根自己寫 text-body(:58);T6:noteTone(:24);BA-tutorial-width:三則各自給整頁寬 max-w-3xl(:29 :58 :76)
    expect: [['R5', 58], ['R10', 24], ['R13', 29], ['R13', 58], ['R13', 76]],
  },
  {
    file: 'packages/design-system/src/components/Badge/badge.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/badge.principles.stories.be2f1324.tsx.txt',
    blob: '724523454c05309671a2505554d3f9d23335ad52',
    // T5:規則標題「✓ 正確做法」(舊版檔第 268 行)
    expect: [['R10', 268]],
  },
  {
    file: 'packages/design-system/src/tokens/color/color.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/color.stories.be2f1324.tsx.txt',
    blob: '9e0a97ecc66e176f245feee0649f5ed8e9c201e5',
    // T7:Semantic 的 SectionLabel 段落清單(:257)、Interactive(:352)、手寫 <section>(:441)
    expect: [['R12', 257], ['R12', 352], ['R2', 441]],
  },
  {
    file: 'packages/design-system/src/tokens/uiSize/uiSize.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/uiSize.stories.be2f1324.tsx.txt',
    blob: 'bbb4743d0f0011aa8108358e8d804aa339c583a6',
    // T7:手寫 <h2>(:71 :85)、段落清單(:70)
    expect: [['R2', 71], ['R2', 85], ['R12', 70]],
  },
  {
    file: 'packages/design-system/src/tokens/radius/radius.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/radius.stories.be2f1324.tsx.txt',
    blob: '767b52b1801acd30c52ae21e2b44bc917d49c286',
    // T7:「<code font-medium>rounded-xs</code> + 說明」標題列開頭的三塊(:34)
    expect: [['R12', 34]],
  },
  {
    file: 'packages/design-system/src/patterns/action-bar/action-bar.stories.tsx',
    fixture: 'scripts/test-fixtures/tutorial-page/action-bar.stories.be2f1324.tsx.txt',
    blob: 'b3bd5cf9ec1519f5663808dc1969a8cb23744a3b',
    // T9 / N2:ToolbarFrame 手刻 52px 標題列(:35)、兩個手刻 52px 工具列(:316 :420)
    expect: [['R10', 35], ['R10', 316], ['R10', 420]],
  },
]

/** be2f1324 的共用元件:自己寫字級與間距、沒有三段段名、還有 noteTone、用 Children.count → R8 / R14 */
export const BASE_HELPER = { fixture: 'scripts/test-fixtures/tutorial-page/tutorial-page.be2f1324.tsx.txt', blob: 'a936b95a28faf7d52420cc150b5bc78a8b505909' }

export const CLEAN = `import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/design-system/components/Button/button'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, TutorialSection, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = { title: 'Design System/Components/Demo/設計原則', component: Button }
export default meta
type Story = StoryObj

// 範例的說明 = ExampleCaption(共用);規則 = 每頁一行 createTutorialRule
const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })
const ITEMS = ['複製連結', '重新命名']

export const UsageGuidance: Story = {
  name: '使用指引', render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <div className="max-w-prose"><p>適合的場景</p></div>
      </UsageSection>
      <UsageSection kind="whenNot">
        <>
          <TutorialRule title="❌ 不用來導覽" note="說明">
            <div className="rounded-md border p-[var(--layout-space-loose)]">
              <h3 className="text-h6 font-medium">產品卡片標題</h3>
            </div>
            <ExampleCaption>↑ 說明</ExampleCaption>
          </TutorialRule>
        </>
        {ITEMS.map((t) => <TutorialRule key={t} title={t} />)}
        {true && <TutorialRule title="條件式規則" />}
      </UsageSection>
      <UsageSection kind="siblings"><TutorialList><li><StoryLink kind="Design System/Components/Demo/展示" name="基本">相近元件</StoryLink>:差在哪裡</li></TutorialList></UsageSection>
    </TutorialPage>
  ),
}

export const DemoInRender: Story = {
  render: () => {
    const Demo = () => (
      <TutorialPage>
        <ExampleGroup><p>說明</p><Button>送出</Button></ExampleGroup>
      </TutorialPage>
    )
    return <Demo />
  },
}

export const ComponentOnly: Story = { args: { children: '只渲染元件本身' } }

export const SideBySide: Story = {
  render: () => (
    <TutorialPage>
      <TutorialSection title="並排比較">
        <div className="grid max-w-2xl grid-cols-2 gap-[var(--layout-space-loose)]">
          <div><h3 className="text-h6 font-semibold">這樣</h3><p>說明</p></div>
          <div><h3 className="text-h6 font-semibold">那樣</h3><p>說明</p></div>
        </div>
        <TutorialList><li>清單項(圓點、左縮排與列距是 TutorialList 的幾何)</li></TutorialList>
        <ExampleGroup><Button>送出</Button><ExampleCaption>↑ 說明</ExampleCaption></ExampleGroup>
        <Button className="h-8 px-4">元件自己的高度 / 內距在它的框內,不算塊距</Button>
        <div className="relative h-52 rounded-md bg-canvas"><Button>範例畫布:有內容的框,高度是它自己的</Button></div>
        <TutorialRule title="✅ 範例本身是一份清單" note="排成 flex / grid 的清單是範例,不是說明清單">
          <ul className="flex flex-col gap-2"><li>上傳中 · 42%</li></ul>
          <ExampleCaption warn>↑ ❌ 反例的說明也可以帶對錯記號</ExampleCaption>
        </TutorialRule>
      </TutorialSection>
    </TutorialPage>
  ),
}
`

/** 合成違規:[名稱, [[替換前, 替換後], …], 預期規則, 預期行(以替換後的檔案計)];替換前 = null 表示整頁不用 TutorialPage */
export const MUTATIONS = [
  ['自抄 Rule helper', [["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nconst Rule = ({ title }: { title: string }) => <div><h3>{title}</h3></div>\n"]], 'R2', 13],
  ['手寫 <section> + <h2> 段落', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <section><h2 className="text-h3">何時用</h2></section>\n']], 'R2', 18],
  ['規則被手寫的間距容器包著(bottom 當段落距)', [
    ['        <>\n          <TutorialRule title="❌ 不用來導覽" note="說明">', '        <div className="mt-[var(--layout-space-bottom)]">\n          <TutorialRule title="❌ 不用來導覽" note="說明">'],
    ['          </TutorialRule>\n        </>\n', '          </TutorialRule>\n        </div>\n'],
  ], 'R3', 22],
  ['story 根節點是 <div>', [
    ['    <TutorialPage>\n      <UsageSection kind="when">\n', '    <div className="flex flex-col gap-[var(--layout-space-loose)]">\n      <UsageSection kind="when">\n'],
    ['</UsageSection>\n    </TutorialPage>\n', '</UsageSection>\n    </div>\n'],
  ], 'R1', 16],
  ['TutorialPage 直接放手刻的規則外框', [['      <UsageSection kind="when">\n', '      <div><h3 className="text-h6 font-semibold">手刻規則</h3><p>說明</p></div>\n      <UsageSection kind="when">\n']], 'R4', 17],
  ['TutorialPage 的 className 帶間距', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"gap-[var(--layout-space-bottom)]\">\n      <UsageSection kind=\"when\">\n']], 'R5', 16],
  ['createTutorialRule 寫在 render 裡', [['    const Demo = () => (\n', '    const Inner = createTutorialRule({})\n    const Demo = () => (\n']], 'R6', 39],
  ['段落裡的塊自帶 margin(說明塊 mb-loose)', [['<div className="max-w-prose">', '<div className="max-w-prose mb-[var(--layout-space-loose)]">']], 'R4', 18],
  ['loose × 2 寫在共用元件以外', [['<div className="max-w-prose">', '<div className="max-w-prose mt-[calc(var(--layout-space-loose)*2)]">']], 'R7', 18],
  ['整頁沒用 TutorialPage', null, 'R1', 1],
  // ── 2026-10-14 審查抓到的繞法(a)–(g)與同族;每一條在修閘之前都是 exit 0 ──
  ['(a) 頁的直接子層放空白 spacer(h-loose)', [['      <UsageSection kind="when">\n', '      <div aria-hidden className="h-[var(--layout-space-loose)]" />\n      <UsageSection kind="when">\n']], 'R4', 17],
  ['(a) 段落的直接子層放空白 spacer(h-8)', [['        <>\n          <TutorialRule title="❌ 不用來導覽"', '        <div aria-hidden className="h-8" />\n        <>\n          <TutorialRule title="❌ 不用來導覽"']], 'R4', 21],
  ['(b) 說明塊用 padding 代替 margin(pt-loose)', [['<div className="max-w-prose">', '<div className="max-w-prose pt-[var(--layout-space-loose)]">']], 'R4', 18],
  ['(b) 說明塊用 padding 代替 margin(pt-8)', [['<div className="max-w-prose">', '<div className="max-w-prose pt-8">']], 'R4', 18],
  ['(b) 加了 variant 前綴的 margin(md:mt-8)', [['<div className="max-w-prose">', '<div className="max-w-prose md:mt-8">']], 'R4', 18],
  ['(c) inline style marginTop', [['<div className="max-w-prose">', "<div className=\"max-w-prose\" style={{ marginTop: 'var(--layout-space-loose)' }}>"]], 'R4', 18],
  ['(c) style 不是字面物件(讀不到 ≠ 沒有)', [['<div className="max-w-prose">', '<div className="max-w-prose" style={spacer}>']], 'R4', 18],
  ['(c) className 不是字面值(讀不到 ≠ 沒有)', [['<div className="max-w-prose">', '<div className={blockClass}>']], 'R4', 18],
  ['(d) TutorialPage 的 arbitrary variant [&>*+*]:mt-8', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"[&>*+*]:mt-8\">\n      <UsageSection kind=\"when\">\n']], 'R5', 16],
  ['(d) TutorialPage 的 *:mb-8', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"*:mb-8\">\n      <UsageSection kind=\"when\">\n']], 'R5', 16],
  ['(e) 頁裡一個容器包兩則手刻規則', [['      <UsageSection kind="when">\n', '      <div className="flex flex-col gap-[var(--layout-space-loose)]">\n        <div><h3 className="text-h6 font-semibold">❌ 手刻規則一</h3><p>說明</p></div>\n        <div><h3 className="text-h6 font-semibold">❌ 手刻規則二</h3><p>說明</p></div>\n      </div>\n      <UsageSection kind="when">\n']], 'R4', 17],
  ['(e) 說明塊裡、前言之後再下一層疊兩則手刻規則', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <div className="max-w-prose">\n          <p>適合的場景</p>\n          <div className="flex flex-col gap-8">\n            <div><h4 className="text-h6 font-semibold">❌ 手刻規則一</h4><p>說明</p></div>\n            <div><h4 className="text-h6 font-semibold">❌ 手刻規則二</h4><p>說明</p></div>\n          </div>\n        </div>\n']], 'R4', 18],
  ['(e) 說明塊裡平鋪兩個手寫小標', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <div className="max-w-prose"><p>前言</p><h5>一</h5><p>說明</p><h5>二</h5><p>說明</p></div>\n']], 'R4', 18],
  ['(e) 單欄 grid 疊兩則手刻規則(只有多欄才算並排)', [['<div className="grid max-w-2xl grid-cols-2 gap-[var(--layout-space-loose)]">', '<div className="grid max-w-2xl gap-[var(--layout-space-loose)]">']], 'R4', 54],
  ['(f) 函式 story(CSF2)手刻規則、不經 TutorialPage', [["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nexport const ExtraRule = () => (<div className=\"flex flex-col gap-[var(--layout-space-loose)]\"><div><h3 className=\"text-h6 font-semibold\">❌ 手刻規則</h3><p>說明</p></div><div><h3 className=\"text-h6 font-semibold\">✅ 手刻規則二</h3><p>說明</p></div></div>)\n"]], 'R1', 13],
  ['(f) export function story 不經 TutorialPage', [["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nexport function ExtraPage() {\n  return <div><p>說明</p></div>\n}\n"]], 'R1', 14],
  ['(g) 改名的教學框小元件 RuleBlock', [["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nconst RuleBlock = ({ title, children }: { title: string; children: React.ReactNode }) => (<div className=\"mb-[var(--layout-space-loose)]\"><h3 className=\"text-h6 font-semibold\">{title}</h3>{children}</div>)\n"]], 'R2', 13],
  ['(g) 自定標題小元件(根節點就是 <h4>)', [["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nconst Heading = ({ children }: { children: React.ReactNode }) => <h4 className=\"text-h6 font-semibold\">{children}</h4>\nconst Block = ({ title, children }: { title: string; children: React.ReactNode }) => (\n  <div className=\"flex flex-col\"><div><Heading>{title}</Heading></div>{children}</div>\n)\n"]], 'R2', 13],
  ['(g) 教學框把標題再包一層、標題是同檔小元件(Sidebar 舊寫法)', [["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nconst Heading = ({ children }: { children: React.ReactNode }) => <h4 className=\"text-h6 font-semibold\">{children}</h4>\nconst Block = ({ title, children }: { title: string; children: React.ReactNode }) => (\n  <div className=\"flex flex-col\"><div><Heading>{title}</Heading></div>{children}</div>\n)\n"]], 'R2', 14],
  ['同檔小元件當 spacer 放進頁裡', [
    ["const ITEMS = ['複製連結', '重新命名']\n", "const ITEMS = ['複製連結', '重新命名']\nconst Gap = () => <div aria-hidden className=\"h-8\" />\n"],
    ['      <UsageSection kind="when">\n', '      <Gap />\n      <UsageSection kind="when">\n'],
  ], 'R4', 18],
  ['外部元件帶 margin 放進段落', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <Button className="mt-8">送出</Button>\n']], 'R4', 18],
  ['ExampleGroup(無框的排版小幫手)帶 padding', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <ExampleGroup className="pt-8"><p>說明</p></ExampleGroup>\n']], 'R4', 18],
  ['ExampleGroup 裡以手寫標題開頭', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <ExampleGroup><h4 className="text-h6 font-semibold">手刻規則</h4><Button>送出</Button></ExampleGroup>\n']], 'R4', 18],
  ['render 裡定義的手刻規則小元件放進頁裡', [['    const Demo = () => (\n      <TutorialPage>\n', '    const R = ({ t }: { t: string }) => <div><h3>{t}</h3><p>說明</p></div>\n    const Demo = () => (\n      <TutorialPage>\n        <R t="手刻規則" />\n']], 'R4', 42],
  // ── 2026-10-20 教學頁稽核(預期行可以是字串:= 注入後的檔案裡第一個含該字串的行)──
  ['(T2) TutorialPage 自帶字級', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"text-body\">\n      <UsageSection kind=\"when\">\n']], 'R5', 16],
  ['(T2) TutorialPage 自帶字色', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"text-foreground\">\n      <UsageSection kind=\"when\">\n']], 'R5', 16],
  // BA-tutorial-width(2026-11-05):頁根自訂整頁寬,各種寫法都紅;同一頁把寬度寫在範例區 / 示範塊上 = 乾淨頁本身(0 筆)
  ['(BA-tutorial-width) TutorialPage 自訂整頁寬 max-w-3xl', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"max-w-3xl\">\n      <UsageSection kind=\"when\">\n']], 'R13', 16],
  ['(BA-tutorial-width) TutorialPage 固定寬 w-[640px]', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className=\"w-[640px]\">\n      <UsageSection kind=\"when\">\n']], 'R13', 16],
  ['(BA-tutorial-width) TutorialPage 用 cn(…) 拼寬度', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage className={cn(\'max-w-prose\')}>\n      <UsageSection kind=\"when\">\n']], 'R13', 16],
  ['(BA-tutorial-width) TutorialPage 用 style 給寬', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage style={{ maxWidth: 640 }}>\n      <UsageSection kind=\"when\">\n']], 'R13', 16],
  ['(BA-tutorial-width) TutorialPage 展開 props', [['    <TutorialPage>\n      <UsageSection kind=\"when\">\n', '    <TutorialPage {...pageProps}>\n      <UsageSection kind=\"when\">\n']], 'R13', 16],
  ['(T4) 使用指引的 story 名稱不是「使用指引」', [["  name: '使用指引', render", "  name: '使用準則', render"]], 'R9', 15],
  ['(T4) 使用指引少了一段(沒有 siblings)', [['      <UsageSection kind="siblings">', '      <div>']], 'R9', 16],
  ['(T4) 使用指引三段順序錯', [['<UsageSection kind="when">', '<UsageSection kind="siblings">'], ['<UsageSection kind="siblings"><TutorialList>', '<UsageSection kind="when"><TutorialList>']], 'R9', 16],
  ['(T4) 使用指引前面多一段說明塊(段落外的 prose)', [['      <UsageSection kind="when">\n', '      <p>前言</p>\n      <UsageSection kind="when">\n']], 'R9', 16],
  ['(T4) 手寫 TutorialSection 段名「何時用」', [['      <UsageSection kind="when">\n        <div className="max-w-prose"><p>適合的場景</p></div>\n      </UsageSection>\n', '      <TutorialSection title="何時用">\n        <div className="max-w-prose"><p>適合的場景</p></div>\n      </TutorialSection>\n']], 'R9', 17],
  ['(T4) UsageSection 用在使用指引以外', [['        <ExampleGroup><p>說明</p><Button>送出</Button></ExampleGroup>\n', '        <UsageSection kind="when"><p>說明</p></UsageSection>\n']], 'R9', 41],
  ['(T4) 沒有使用指引、也不是舊 split style', [['export const UsageGuidance: Story', 'export const Usage: Story']], 'R9', 1],
  ['(T6) 自抄說明元件 Label', [['// 範例的說明 = ExampleCaption(共用);規則 = 每頁一行 createTutorialRule\n', 'const Label = ({ children }: { children: React.ReactNode }) => <p className="text-footnote">{children}</p>\n']], 'R10', 10],
  ['(T6) 改名的說明元件 Hint(span)', [['// 範例的說明 = ExampleCaption(共用);規則 = 每頁一行 createTutorialRule\n', 'const Hint = ({ children }: { children: React.ReactNode }) => <span className="text-caption text-fg-secondary">{children}</span>\n']], 'R10', 10],
  ['(T6) createTutorialRule({ caption })', [['createTutorialRule({ examples: true,', 'createTutorialRule({ caption: ExampleCaption,']], 'R10', 11],
  ['(T6) createTutorialRule({ noteTone })', [["examplesClassName: 'max-w-md' })", "examplesClassName: 'max-w-md', noteTone: 'secondary' })"]], 'R10', 11],
  ['(T6) 手寫 LinkTo 連結', [['<StoryLink kind="Design System/Components/Demo/展示" name="基本">相近元件</StoryLink>', '<LinkTo kind="Design System/Components/Demo/展示" name="基本"><span className="text-primary">相近元件</span></LinkTo>']], 'R10', 32],
  ['(T3) 手寫 <ul> 說明清單(沒有 class)', [['<TutorialList><li>清單項', '<ul><li>清單項'], ['</li></TutorialList>\n        <ExampleGroup>', '</li></ul>\n        <ExampleGroup>']], 'R10', '<ul><li>清單項'],
  ['(T3) 手寫 <ul className="list-inside list-disc">', [['<TutorialList><li>清單項', '<ul className="list-inside list-disc"><li>清單項'], ['</li></TutorialList>\n        <ExampleGroup>', '</li></ul>\n        <ExampleGroup>']], 'R10', '<ul className="list-inside'],
  ['(T3) 手寫 <ol className="space-y-1">', [['<TutorialList><li>清單項', '<ol className="space-y-1"><li>清單項'], ['</li></TutorialList>\n        <ExampleGroup>', '</li></ol>\n        <ExampleGroup>']], 'R10', '<ol className="space-y-1">'],
  ['(T5) 清單項以「❌ 禁:」開頭', [['<li><StoryLink', '<li>❌ 禁:<StoryLink']], 'R10', 32],
  ['(T5) 手寫的對錯 <h3>(並排比較裡也算)', [['<h3 className="text-h6 font-semibold">這樣</h3>', '<h3 className="text-caption font-medium">✅ 這樣</h3>']], 'R10', '✅ 這樣'],
  ['(T5) 規則標題用 ✓', [['title="❌ 不用來導覽"', 'title="✓ 不用來導覽"']], 'R10', 22],
  ['(T5) 規則標題用 ⚠️', [['title="❌ 不用來導覽"', 'title="⚠️ 不用來導覽"']], 'R10', 22],
  ['(T5) 規則標題(JSX)用 ✗', [['title="❌ 不用來導覽"', 'title={<>✗ 不用 <code>nav</code> 導覽</>}']], 'R10', 22],
  ['(T5) 說明用 ✗(箭頭之後)', [['<ExampleCaption>↑ 說明</ExampleCaption>\n          </TutorialRule>', '<ExampleCaption>↑ ✗ 說明</ExampleCaption>\n          </TutorialRule>']], 'R10', 26],
  ['(T7 / T8) 頁裡的塊以「code 半粗體 + 說明」標題列開頭(radius 舊名稱列)', [['      <UsageSection kind="when">\n', '      <div><div className="flex items-baseline gap-2"><code className="text-caption font-medium">rounded-xs</code><span>2px</span></div><div>樣本</div></div>\n      <UsageSection kind="when">\n']], 'R4', 17],
  ['(T8) 段落裡的塊以 span 半粗體標題開頭(item-anatomy 舊寫法)', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <div><span className="text-caption font-semibold">Scanning</span><div>樣本</div></div>\n']], 'R4', 18],
  ['(T8) 段落裡疊兩塊大寫小字開頭的區塊', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <div className="flex flex-col gap-4">\n          <div><p className="text-caption uppercase tracking-wider">Status</p><div>色票</div></div>\n          <div><p className="text-caption uppercase tracking-wider">Other</p><div>色票</div></div>\n        </div>\n']], 'R4', 18],
  ['(T15) 規則範例裡逐顆寫 self-start', [['<h3 className="text-h6 font-medium">產品卡片標題</h3>', '<h3 className="text-h6 font-medium">產品卡片標題</h3>'], ['            <ExampleCaption>↑ 說明</ExampleCaption>\n          </TutorialRule>', '            <ExampleCaption>↑ 說明</ExampleCaption>\n            <Dialog><DialogTrigger asChild><Button className="self-start">建立專案</Button></DialogTrigger></Dialog>\n          </TutorialRule>']], 'R10', 27],
  ['(T15) 範例自己的版面裡的 self-start 不算(對照組)', [['<h3 className="text-h6 font-medium">產品卡片標題</h3>', '<h3 className="text-h6 font-medium">產品卡片標題</h3><div className="inline-flex self-start">藍圖</div>']], null, 0],
  ['(T9) 手刻的工具列標題列(橫向一列寫死 px 高度)', [['        <div className="max-w-prose"><p>適合的場景</p></div>\n', '        <div className="flex items-center justify-between min-h-[52px] border rounded-lg"><span className="text-body font-bold">文件</span><Button>送出</Button></div>\n']], 'R10', 18],
  ['(T13) 範例區只放一個空的 <div />', [['{ITEMS.map((t) => <TutorialRule key={t} title={t} />)}', '<TutorialRule title="空範例區"><div /></TutorialRule>']], 'R11', 29],
]

/** Tokens / Patterns 文件頁(T7 甲):[名稱, 檔案, 內容, 預期 [規則, 行] 或 null(= 0 筆)] */
export const DOC_PAGE_CASES = [
  ['SectionLabel(大寫小字 <p>)開頭的兩塊 = 手刻段落', `${SRC}/tokens/demo/demo.stories.tsx`,
    'const SectionLabel = ({ children }: { children: React.ReactNode }) => <p className="text-caption font-medium uppercase tracking-wider text-fg-muted">{children}</p>\nexport const Overview = { render: () => (\n  <div className="space-y-[var(--layout-space-loose)]">\n    <div><SectionLabel>Status</SectionLabel><div>色票</div></div>\n    <div><SectionLabel>Other</SectionLabel><div>色票</div></div>\n  </div>\n) }\n', ['R12', 3]],
  ['<p font-medium> 開頭的兩塊(density UI 尺寸舊寫法)', `${SRC}/tokens/demo/demo.stories.tsx`,
    'export const UISize = { render: () => (\n  <div className="max-w-2xl space-y-[var(--layout-space-loose)]">\n    <div><p className="mb-[var(--layout-space-tight)] text-caption font-medium text-fg-muted">Field Height</p><table /></div>\n    <div><p className="mb-[var(--layout-space-tight)] text-caption font-medium text-fg-muted">Table Row</p><table /></div>\n  </div>\n) }\n', ['R12', 2]],
  ['「<code font-medium> + 說明」標題列開頭的兩塊(radius 舊寫法)', `${SRC}/tokens/demo/demo.stories.tsx`,
    'export const Overview = { render: () => (\n  <div className="max-w-2xl space-y-[var(--layout-space-loose)]">\n    <div><div className="flex items-baseline gap-2"><code className="text-caption font-medium">rounded-xs</code><span>2px</span></div><div>樣本</div></div>\n    <div><div className="flex items-baseline gap-2"><code className="text-caption font-medium">rounded-md</code><span>4px</span></div><div>樣本</div></div>\n  </div>\n) }\n', ['R12', 2]],
  ['手寫 <h2> 段落(uiSize 舊寫法)', `${SRC}/tokens/demo/demo.stories.tsx`,
    'export const Overview = { render: () => (\n  <div>\n    <h2 className="text-h3">Field Height</h2>\n    <table />\n  </div>\n) }\n', ['R2', 3]],
  ['Patterns 頁:chrome 標題槽裡的 <h2> 是範例的產品標題 → 0 筆', `${SRC}/patterns/demo/demo.stories.tsx`,
    'export const WithTabs = () => (\n  <div className="rounded-lg border">\n    <ChromeHeader><h2 className="flex-1 truncate text-body-lg font-medium">Acme 品牌改版專案</h2></ChromeHeader>\n  </div>\n)\n', null],
  ['Tokens 頁:一張 token 表裡的分組列(單獨一行、後面接同一張表的列)→ 0 筆', `${SRC}/tokens/demo/demo.stories.tsx`,
    'export const Overview = { render: () => (\n  <div className="max-w-2xl">\n    <p className="py-2 text-caption font-medium text-fg-muted">Field Height</p>\n    <Row token="--field-height-lg" />\n    <p className="py-2 text-caption font-medium text-fg-muted">Table Row</p>\n    <Row token="--table-row-lg" />\n  </div>\n) }\n', null],
  ['Tokens 頁:TutorialPage + TutorialSection → 0 筆', `${SRC}/tokens/demo/demo.stories.tsx`,
    "import { TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'\nexport const Overview = { render: () => (\n  <TutorialPage>\n    <TutorialSection title=\"Status\"><div>色票</div></TutorialSection>\n    <TutorialSection title=\"Other\"><div className=\"relative h-52 rounded-md bg-canvas\"><span>畫布</span></div></TutorialSection>\n  </TutorialPage>\n) }\n", null],
]

export function runSelftest(root = SCRIPT_ROOT) {
  const fails = []
  const ok = []
  const expect = (cond, msg) => (cond ? ok.push(msg) : fails.push(msg))
  const file = `${SRC}/components/Demo/demo.principles.stories.tsx`
  // 綠:乾淨的合成頁
  const clean = checkTutorialFile(file, CLEAN)
  expect(clean.length === 0, `乾淨的合成頁 0 筆(實得 ${clean.length}:${clean.map((h) => `${h.rule}:${h.line} ${h.message}`).join(' / ')})`)
  // 同一段放在 patterns 文件頁也 0 筆;但 patterns 頁不要求 TutorialPage
  expect(checkTutorialFile(`${SRC}/patterns/demo/demo.stories.tsx`, 'export const A = { render: () => <div>沒有教學框</div> }\n').length === 0, 'Patterns 文件頁沒有教學框 → 0 筆')
  // 紅:每個合成違規在指定行
  for (const [name, edits, rule, line] of MUTATIONS) {
    let text = CLEAN
    if (edits === null) text = CLEAN.replace(/TutorialPage/g, 'PageShell')
    else for (const [from, to] of edits) { expect(text.includes(from), `對照組「${name}」的注入點存在`); text = text.replace(from, to) }
    const hits = checkTutorialFile(file, text).concat(checkLooseTimesTwo(file, text))
    if (rule === null) { expect(hits.length === 0, `「${name}」→ 0 筆(實得 ${hits.map((h) => `${h.rule}:${h.line}`).join(' ') || '0 筆'})`); continue }
    const want = typeof line === 'string' ? text.split('\n').findIndex((l) => l.includes(line)) + 1 : line
    expect(want > 0 && hits.some((h) => h.rule === rule && h.line === want), `「${name}」→ ${rule} 在 :${want}(實得 ${hits.map((h) => `${h.rule}:${h.line}`).join(' ') || '0 筆'})`)
  }
  // Tokens / Patterns 文件頁(T7 甲)
  for (const [name, f, text, want] of DOC_PAGE_CASES) {
    const hits = checkTutorialFile(f, text)
    if (want === null) expect(hits.length === 0, `${name}(實得 ${hits.map((h) => `${h.rule}:${h.line}`).join(' ') || '0 筆'})`)
    else expect(hits.some((h) => h.rule === want[0] && h.line === want[1]), `${name} → ${want[0]} :${want[1]}(實得 ${hits.map((h) => `${h.rule}:${h.line}`).join(' ') || '0 筆'})`)
  }
  // 紅:Patterns 文件頁自抄 Rule(Action Bar 原本的形狀)
  const patternRule = 'const Rule = ({ title }: { title: string }) => (\n  <div className="mb-[var(--layout-space-loose)]"><h3>{title}</h3></div>\n)\n'
  expect(checkTutorialFile(`${SRC}/patterns/action-bar/action-bar.stories.tsx`, patternRule).some((h) => h.rule === 'R2' && h.line === 1), 'Patterns 文件頁自抄 Rule → R2 :1')
  // 紅:c6c192a1 的真檔
  for (const fx of BASE_FIXTURES) {
    const raw = readFileSync(join(root, fx.fixture))
    if (gitBlobId(raw) !== fx.blob) throw new InstrumentError(`對照組 fixture ${fx.fixture} 不是原檔(blob ${gitBlobId(raw)} ≠ ${fx.blob})`)
    const hits = checkTutorialFile(fx.file, raw.toString('utf8'))
    const commit = fx.fixture.match(/\.([0-9a-f]{8})\.tsx\.txt$/)?.[1] ?? '?'
    for (const [rule, line] of fx.expect) expect(hits.some((h) => h.rule === rule && h.line === line), `${commit} ${fx.file.split('/').pop()} → ${rule} :${line}(實得 ${hits.map((h) => `${h.rule}:${h.line}`).join(' ')})`)
  }
  // R8:共用元件的骨架 —— 現況綠;頁根 / 段落 / 級數對照 / 說明各改掉一處 → 紅
  const helper = readFileSync(join(root, HELPER), 'utf8')
  const heading = readFileSync(join(root, HEADING_HELPER), 'utf8')
  const swap = (text, from, to) => { expect(text.includes(from), `對照組要改的「${from}」真的存在`); return text.replace(from, to) }
  const r8 = (t, h = heading) => checkHelper(t, h).filter((x) => x.rule === 'R8').map((x) => x.message)
  expect(r8(helper).length === 0, `現況的 tutorial-page.tsx + section-heading.tsx R8 0 筆(實得 ${JSON.stringify(r8(helper))})`)
  expect(r8(helper, swap(heading, "3: 'document-h3'", "3: 'document-h2'")).some((m) => m.includes('標題級數')), '標題 3 套成標題 2 的樣子 → R8')
  expect(r8(helper, swap(heading, 'const Tag = `h${level}`', 'const Tag = `h3`')).some((m) => m.includes('同一個 level')), '標籤寫死 h3、樣子照級數 → R8')
  expect(r8(helper, swap(heading, "cn('document-text', className)", "cn('document-caption', className)")).some((m) => m.includes('document-text')), '標題底下的說明改成圖說的樣子 → R8')
  expect(r8(helper, '').some((m) => m.includes('標題級數')), '不給 section-heading.tsx → 級數量不到 → R8(不讀成通過)')
  expect(r8(swap(helper, "from './section-heading'", "from './other-heading'").replaceAll("from './section-heading'", "from './other-heading'")).some((m) => m.includes('標題級數')), 'tutorial-page 不再從 ./section-heading 匯入 → 不讀它 → R8')
  expect(r8(swap(helper, '<div data-tutorial-page="" className="document-flow">', '<div data-tutorial-page="" className="document-flow gap-4">')).some((m) => m.includes('TutorialPage')), '頁根多一個間距 class → R8')
  expect(r8(swap(helper, 'data-tutorial-section="" data-document-level={level}', 'data-tutorial-section=""')).some((m) => m.includes('TutorialSection')), '段落沒寫級數(上方距離會落回一般塊距)→ R8')
  expect(r8(swap(helper, 'mt-[var(--layout-space-loose)]', 'mt-[var(--layout-space-bottom)]')).some((m) => m.includes('--layout-space-bottom')), '借 --layout-space-bottom → R8')
  const LT2 = 'className="gap-[calc(var(--layout-space-loose)*2)]"'
  expect(checkLooseTimesTwo(`${SRC}/components/FileViewer/file-viewer.tsx`, LT2).length === 0, '產品元件原始碼的區塊 ↔ 區塊 → 不算(layoutSpace 規則 3「組 ↔ 組」)')
  expect(checkLooseTimesTwo(`${SRC}/components/FileViewer/file-viewer.stories.tsx`, LT2).length === 1, 'story 檔手寫 loose × 2 → R7 仍紅')
  expect(checkLooseTimesTwo(`${SRC}/stories-helpers/examples/other-helper.tsx`, LT2).length === 1, 'stories-helpers 其他檔手寫 loose × 2 → R7 仍紅')
  expect(checkLooseTimesTwo(HELPER, helper).length === 0 && checkLooseTimesTwo(HELPER, LT2).length === 1, 'tutorial-page.tsx 現況 0 筆;寫回 loose × 2 → R7(2026-12-22 起它不再是例外)')
  // R7 放行:檢視頁左右兩欄的欄距(layoutSpace 規則 3「組 ↔ 組」)—— 兩面都要成立
  {
    const at = `${SRC}/components/Accordion/accordion.anatomy.stories.tsx`
    const G2 = 'gap-[calc(var(--layout-space-loose)*2)]'
    const n = (cls) => checkLooseTimesTwo(at, `const V = () => <div className="${cls}"><p>左</p><p>右</p></div>\n`).length
    expect(n(`grid grid-cols-[1fr_320px] ${G2}`) === 0, 'R7 放行:彈性欄 + 固定寬檢視欄的欄距')
    expect(n(`grid ${G2} p-8 xl:grid-cols-[minmax(0,1fr)_340px]`) === 0, 'R7 放行:帶斷點的同一種兩欄')
    for (const [cls, why] of [[`grid ${G2}`, '單欄直排'], [`flex flex-col ${G2}`, '上下疊的段落'], [`grid grid-cols-2 ${G2}`, '等寬兩欄(不是檢視頁版型)'],
      [`grid grid-cols-[1fr_1fr_320px] ${G2}`, '三欄'], [`grid grid-cols-[1fr_320px] mt-[calc(var(--layout-space-loose)*2)]`, '兩欄上的上外距'], [`grid-cols-[1fr_320px] flex ${G2}`, '沒有 grid']]) {
      expect(n(cls) === 1, `R7 紅:${why}`)
    }
  }
  // R7 不算:LivePx 的 length 是把長度印成字;真的拿 loose × 2 排版仍紅
  {
    const at = `${SRC}/components/Demo/demo.anatomy.stories.tsx`
    const L2 = 'calc(2 * var(--layout-space-loose))'
    const n = (jsx, from = "import { DocTable, LivePx } from '@/design-system/stories-helpers/anatomy/anatomy-utils'") => checkLooseTimesTwo(at, `${from}\nconst V = () => ${jsx}\n`).length
    expect(n(`<p>目前是 <LivePx length="${L2}" /></p>`) === 0, 'R7 不算:LivePx 印出 loose × 2 現在幾 px')
    for (const [jsx, why, from] of [[`<LivePx length="${L2}" className="mt-[calc(var(--layout-space-loose)*2)]" />`, 'LivePx 自己的 className 拿來排版'],
      [`<div style={{ marginTop: '${L2}' }}><LivePx length="--layout-space-loose" /></div>`, '外層用 inline style 排版'], [`<Spacer length="${L2}" />`, '別的元件的 length'],
      [`<LivePx length="${L2}" />`, '自己寫的同名元件', "import { LivePx } from './live-px'"]]) expect(n(jsx, from) === 1, `R7 紅:${why}`)
  }
  // R7 放行:範例畫面裡上下疊的幾塊,每一塊都以自己的標題開頭(layoutSpace 規則 3「組 ↔ 組」)—— 兩面都要成立
  {
    const at = `${SRC}/components/Demo/demo.stories.tsx`
    const G2 = 'gap-[calc(var(--layout-space-loose)*2)]'
    const block = (t) => `<div className="flex flex-col gap-2"><h3>${t}</h3><Table /></div>`
    const n = (cls, inside) => checkLooseTimesTwo(at, `const V = () => <div className="${cls}">${inside}</div>\n`).length
    expect(n(`flex flex-col ${G2}`, block('成員') + block('邀請中')) === 0, 'R7 放行:兩塊各有標題')
    for (const [cls, inside, why] of [[`flex flex-col ${G2}`, `<p>說明</p>${block('成員')}`, '有一塊不是以標題開頭'], [`flex flex-col ${G2}`, block('成員'), '只有一塊'],
      [`flex flex-col ${G2}`, `說明${block('成員')}${block('邀請中')}`, '中間有散字'], [`flex flex-col md:${G2}`, block('成員') + block('邀請中'), '帶 variant 前綴'],
      [`grid ${G2}`, block('成員') + block('邀請中'), '不是 flex 直排']]) expect(n(cls, inside) === 1, `R7 紅:${why}`)
    // 同一個形狀直接放在教學頁 = 手刻的規則:R7 放行之後仍由 R4 紅
    const page = `import { TutorialPage } from '../../stories-helpers/examples/tutorial-page'\nexport const Rules = { render: () => (\n  <TutorialPage>\n    <div className="flex flex-col ${G2}">${block('規則一')}${block('規則二')}</div>\n  </TutorialPage>\n) }\n`
    expect(checkTutorialFile(`${SRC}/components/Demo/demo.principles.stories.tsx`, page).some((h) => h.rule === 'R4'), '各有標題的幾塊直接放在教學頁 → R4 仍紅')
  }
  // R7 放行:表單按鈕列的上外距(layoutSpace 規則 3「表單欄位 → 表單按鈕列 = loose × 2」,user 2026-11-10)—— 兩面都要成立
  const STORY = `${SRC}/components/Demo/demo.stories.tsx`
  const MT2 = 'mt-[calc(var(--layout-space-loose)*2)]'
  const r7 = (t) => checkLooseTimesTwo(STORY, t).map((h) => h.line)
  expect(r7(`<form>\n  <Field />\n  <ButtonGroup className="${MT2}">\n    <Button>儲存</Button>\n  </ButtonGroup>\n</form>\n`).length === 0, 'R7 放行:<ButtonGroup> 表單按鈕列的 mt loose × 2')
  expect(r7(`<div>\n  <Switch />\n  <div className="${MT2}">\n    {/* 註解 */}\n    <Button>送出</Button>\n  </div>\n</div>\n`).length === 0, 'R7 放行:只包 <Button> 的容器的 mt loose × 2')
  expect(r7(`<ButtonGroup className="gap-[calc(var(--layout-space-loose)*2)]">\n  <Button>儲存</Button>\n</ButtonGroup>\n`).join() === '1', 'R7 紅:ButtonGroup 上寫的是 gap(不是表單按鈕列上外距)')
  expect(r7(`<ButtonGroup className="md:${MT2}">\n  <Button>儲存</Button>\n</ButtonGroup>\n`).join() === '1', 'R7 紅:帶 variant 前綴')
  expect(r7(`<ButtonGroup className={cn('${MT2}', extra)}>\n  <Button>儲存</Button>\n</ButtonGroup>\n`).join() === '1', 'R7 紅:className 不是字面字串(閘讀不到全部 class)')
  expect(r7(`<div className="${MT2}">\n  <Button>送出</Button>\n  <p>說明</p>\n</div>\n`).join() === '1', 'R7 紅:容器混了非按鈕')
  expect(r7(`<section className="${MT2}">\n  <ButtonGroup><Button>儲存</Button></ButtonGroup>\n</section>\n`).join() === '1', 'R7 紅:包的是 ButtonGroup 而非按鈕(上外距應寫在按鈕列自己)')
  expect(r7(`<div className="${MT2}" />\n`).join() === '1', 'R7 紅:空容器')
  expect(r7(`<div className="gap-[calc(var(--layout-space-loose)*2)]">\n  <p>規則</p>\n  <ButtonGroup className="${MT2}"><Button>儲存</Button></ButtonGroup>\n</div>\n`).join() === '1', 'R7:同檔放行與紅並存 → 只紅段落那一處')
  // 真檔兩面:現況 Checkbox 設計原則頁(❌ Switch 同意的「只包 Button 的 div」+ ButtonGroup)0 筆;把按鈕容器塞進一段說明 → 該行紅
  const cbFile = `${SRC}/components/Checkbox/checkbox.principles.stories.tsx`
  const cb = readFileSync(join(root, cbFile), 'utf8')
  const cbDiv = `<div className="${MT2}">`
  expect(cb.includes(cbDiv) && checkLooseTimesTwo(cbFile, cb).length === 0, `真檔 ${cbFile.split('/').pop()} 現況 R7 0 筆`)
  const cbBad = cb.replace(cbDiv, `${cbDiv}\n                <p>說明</p>`)
  const cbWant = cbBad.split('\n').findIndex((l) => l.includes(cbDiv)) + 1
  expect(checkLooseTimesTwo(cbFile, cbBad).map((h) => h.line).join() === String(cbWant), `真檔 ${cbFile.split('/').pop()} 按鈕容器混進說明 → R7 :${cbWant}`)
  // R8(2026-10-20):三段段名 / noteTone / Children.count —— 各注入一種舊形狀紅、be2f1324 的原檔紅
  expect(r8(helper.replace("siblings: '和相近元件怎麼選'", "siblings: 'vs 近親'")).some((m) => m.includes('段名')), '段名改回「vs 近親」→ R8')
  expect(r8(helper.replace('React.Children.toArray(children)', 'React.Children.count(children)')).some((m) => m.includes('toArray')), '改回 Children.count → R8')
  expect(r8(helper.replace('  examplesClassName?: string\n}', "  examplesClassName?: string\n  noteTone?: 'muted' | 'secondary'\n}")).some((m) => m.includes('noteTone')), '加回 noteTone 選項 → R8')
  const baseHelper = readFileSync(join(root, BASE_HELPER.fixture))
  if (gitBlobId(baseHelper) !== BASE_HELPER.blob) throw new InstrumentError(`對照組 fixture ${BASE_HELPER.fixture} 不是 be2f1324 的原檔`)
  const baseR8 = r8(baseHelper.toString('utf8'))
  for (const k of ['TutorialPage', '段名', 'noteTone', 'toArray']) expect(baseR8.some((m) => m.includes(k)), `be2f1324 的 tutorial-page.tsx → R8「${k}」(實得 ${baseR8.length} 筆)`)

  // R14(2026-12-22):文件樣式只有一份 —— 現況綠;每一種第二份各紅並指名檔與行;正當寫法 0 筆
  const all = walkFiles(join(root, SRC)).map((p) => relative(root, p).split(sep).join('/'))
  const now = readDocumentStyle(root, all)
  const r14 = (patch) => checkDocumentStyle({ ...now, ...patch }).map((h) => `${h.file.split('/').pop()}:${h.line} ${h.message}`)
  expect(r14({}).length === 0, `現況 R14 0 筆(實得 ${JSON.stringify(r14({}))})`)
  expect(now.otherCss.length >= 10 && now.otherCss.some(([f]) => f.endsWith('typography.css')), `讀得到 DS 其餘 CSS(實得 ${now.otherCss.length} 支)`)
  const css = now.documentCss
  expect(r14({ documentCss: null }).some((m) => m.includes('讀不到文件樣式')) && r14({ docsPageCss: null }).some((m) => m.includes('讀不到自動')), '正本或自動文件頁讀不到 → R14(不讀成通過)')
  expect(r14({ documentCss: swap(css, 'margin-block-start: calc(var(--spacing) * 3);', 'margin-block-start: 12px;') }).some((m) => m.startsWith('document.css:') && m.includes('寫死 12px')), '正本把塊距寫死 12px → R14')
  expect(r14({ documentCss: `${css}\n/* 舊值 40px */\n` }).length === 0, '正本註解裡的 40px → 0 筆')
  expect(r14({ otherCss: [...now.otherCss, ['packages/design-system/src/styles/other.css', '\n@utility document-text {\n  color: red;\n}\n']] }).some((m) => m.startsWith('other.css:2 ')), '別支 CSS 又定義 document-text → R14 :2')
  expect(r14({ otherCss: [...now.otherCss, ['packages/design-system/src/styles/other.css', ':root { --document-measure: 720px; }\n']] }).some((m) => m.startsWith('other.css:1 ')), '別支 CSS 改寫 --document-measure → R14')
  expect(r14({ specText: swap(now.specText, '`text-h4` / `font-medium` | 內文字級 × 1.5 |', '`text-h4` / `font-medium` | 內文字級 × 2 |') }).some((m) => m.startsWith('typography.spec.md:') && m.includes('標題 3')), '規格的標題 3 倍數跟正本不同 → R14 指名規格那一列')
  expect(r14({ documentCss: swap(css, 'text-h5 font-medium', 'text-h5 font-bold') }).some((m) => m.includes('標題 4')), '正本改了標題 4 的粗細、規格沒跟 → R14')
  expect(r14({ specText: swap(now.specText, '**一行最寬 760**', '**一行最寬 720**') }).some((m) => m.includes('一行最寬 760')), '規格的最寬跟正本不同 → R14')
  expect(r14({ specText: null }).filter((m) => m.includes('沒量到')).length === 4, '讀不到規格 → R14(不讀成通過)')
  const docs = now.docsPageCss
  const docsLine = (needle, text) => text.slice(0, text.indexOf(needle)).split('\n').length
  for (const [why, from, to, needle] of [
    ['自動文件頁自己寫字級', '& > p { @apply document-text document-gap; }', '& > p { @apply document-text document-gap; font-size: 14px; }', 'font-size: 14px'],
    ['自動文件頁自己寫標題距離', '& > h1 { @apply document-h1; }', '& > h1 { @apply document-h1; margin-block-start: calc(var(--font-body-lg-size) * 2.5); }', 'margin-block-start: calc'],
    ['自動文件頁套了別的 class', '& > hr { @apply document-rule; }', '& > hr { @apply document-rule text-body; }', '@apply document-rule text-body'],
    ['自動文件頁打錯樣式名', '& > h2 { @apply document-h2 ', '& > h2 { @apply document-heading2 ', '@apply document-heading2'],
  ]) {
    const text = swap(docs, from, to)
    expect(r14({ docsPageCss: text }).some((m) => m.startsWith(`docs-page.css:${docsLine(needle, text)} `)), `${why} → R14 :${docsLine(needle, text)}(實得 ${JSON.stringify(r14({ docsPageCss: text }))})`)
  }
  const withHelper = (file, from, to) => r14({ helpers: now.helpers.map(([f, t]) => (f === file ? [f, swap(t, from, to)] : [f, t])) })
  const DOCUMENT_HELPER = STYLE_HELPERS[2]
  const [CAPTION_HELPER, ANATOMY_HELPER] = LAYOUT_HELPERS
  for (const [why, file, from, to, want] of [
    ['內文小工具加回 text-body', DOCUMENT_HELPER, '<p className="document-text">', '<p className="document-text text-body">', '字級'],
    ['內文小工具加回淡色', DOCUMENT_HELPER, '<p className="document-text">', '<p className="document-text text-fg-secondary">', '顏色'],
    ['標題加回半粗體', HEADING_HELPER, "cn(HEADING_CLASS[level], className)", "cn(HEADING_CLASS[level], 'font-semibold', className)", '粗細'],
    ['段落自己寫間距', HELPER, '<section data-tutorial-section="" data-document-level={level} className="document-flow">', '<section data-tutorial-section="" data-document-level={level} className="document-flow gap-[var(--layout-space-loose)]">', '間距'],
    ['圖說小工具自己寫 10px', CAPTION_HELPER, "cn('document-caption'", "cn('text-footnote'", '字級'],
    ['標註小工具自己寫行高', ANATOMY_HELPER, "cn('document-label'", "cn('document-label leading-compact'", '字級'],
    ['標註小工具自己加粗', ANATOMY_HELPER, "'document-label-strong'", "'font-medium'", '粗細'],
    ['圖說小工具自己配錯誤色', CAPTION_HELPER, "'document-caption-warn'", "'text-error'", '顏色'],
    ['小工具打錯樣式名', DOCUMENT_HELPER, '<p className="document-text">', '<p className="document-txt">', '不存在的樣式名'],
  ]) expect(withHelper(file, from, to).some((m) => m.includes(want)), `${why} → R14「${want}」(實得 ${JSON.stringify(withHelper(file, from, to))})`)
  expect(withHelper(ANATOMY_HELPER, "cn('document-label'", "cn('document-label document-label-strong'").length === 0, '標註小工具套正本的小標樣式 → 0 筆')
  const baseR14 = r14({ helpers: now.helpers.map(([f, t]) => (f === HELPER ? [f, baseHelper.toString('utf8')] : [f, t])) })
  for (const k of ['「text-h3」', '「font-semibold」', '間距']) expect(baseR14.some((m) => m.includes(k)), `be2f1324 的 tutorial-page.tsx(自己寫字級、粗細、間距)→ R14${k}(實得 ${baseR14.length} 筆)`)

  // R15(2026-12-22):拿每一個節點來比兄弟或第幾個的選擇器 —— 每一題的答案照展示「整合範例」慢捲實測(標頭)
  const sheets = styleSheets(now)
  const r15 = (cssFiles, sources = []) => checkEveryNodeSelectors(cssFiles, sources).map((h) => `${h.file.split('/').pop()}:${h.line} ${h.message}`)
  expect(r15(sheets, classSources(root, all)).length === 0, `現況 R15 0 筆(實得 ${JSON.stringify(r15(sheets, classSources(root, all)))})`)
  // 真的發生過的那一條(2026-12-22 拿掉:用它的兩個小工具沒有頁面在用)
  const withOldGap = `${css}\n@utility document-gap-next {\n  & + * {\n    @apply document-gap;\n  }\n}\n`
  const gapLine = withOldGap.slice(0, withOldGap.indexOf('  & + * {')).split('\n').length
  expect(r15([[DOCUMENT_CSS, withOldGap]]).some((m) => m.startsWith(`document.css:${gapLine} `) && m.includes('.document-gap-next + *')), `把「& + *」的距離樣式名加回 document.css → R15 document.css:${gapLine}`)
  for (const sel of ['.x + *', '.x ~ *', ':where(.x + *)', '.x + div', '.x + :not(.y)', ':nth-child(2)', '.a, .x + *']) expect(comparesEveryNode(sel), `「${sel}」→ 紅`)
  for (const sel of ['.x', '.x + .y', '.x > *', '.x *', '.x:not(:last-child)', '.flow > * + *', '.flow > :where(* + *)', '.flow > :where(:nth-child(n + 3))', '.x + [data-y]', '.x + p', ':where(.space > :not(:last-child))', '[data-a="b + *"] .x']) expect(!comparesEveryNode(sel), `「${sel}」→ 綠`)
  expect(r15(sheets, [['a.tsx', '<div className="flex [&+*]:mt-2" />']]).some((m) => m.startsWith('a.tsx:1 ')) && r15(sheets, [['a.tsx', '<div className="[&+&]:border-t" />']]).length === 0, 'class 寫 [&+*]: → R15;[&+&]: → 0 筆')
  expect(r15([]).some((m) => m.includes('沒量到')), '一條規則都讀不到 → R15(不讀成通過)')
  // R16(2026-12-22):中文句子中間換行 —— 弄壞會紅、修好會綠;不會多出空格、或本來就要空一格的換行 0 筆
  {
    const at = `${SRC}/components/Demo/demo.anatomy.stories.tsx`
    const r16 = (jsx) => checkSentenceLineBreak(at, `const V = () => (\n${jsx}\n)\n`).map((h) => h.line).join()
    for (const [why, jsx, want] of [
      ['兩邊都是中文字', '  <p>會看到三者的高度\n    完全對齊。</p>', '3'],
      ['句號後面換行', '  <p>\n    按下用 active。\n    再按一次不變。\n  </p>', '4'],
      ['全形逗號後面接英文字', '  <p>狀態透過 context 傳下去，\n    consumer 不用再傳。</p>', '3'],
      ['半形逗號後面接中文字', '  <p>維持相同的節奏,\n    標籤對齊中線。</p>', '3'],
      ['夾了標籤,同一段文字裡換行', '  <p><code>Tag</code> 的字級。\n    中文 <code>sm</code> 用</p>', '3'],
      ['標籤參數的字串', '  <Rule note="第一句寫完。\n    第二句接著寫。" />', '3'],
      ['一段裡斷兩次', '  <p>第一行\n    第二行\n    第三行</p>', '3,4'],
      ['修好:寫成同一行', '  <p>會看到三者的高度完全對齊。</p>', ''],
      ['中文字與英文字之間換行(本來就要空一格)', '  <p>不超過 24 的 action\n    會搶走視線,改用\n    Button 就好。</p>', ''],
      ['文字與標籤之間換行(不會多出空格)', '  <p>\n    高度用\n    <code>sm</code>\n    的理由。\n  </p>', ''],
      ['JSX 註解與程式註解裡的換行', '  <p>{/* 第一行\n    第二行 */}說明。</p>', ''],
    ]) expect(r16(jsx) === want, `R16 ${why} → ${want ? `:${want}` : '0 筆'}(實得 ${r16(jsx) || '0 筆'})`)
    // 真檔兩面:每一種頁各拿一支,現況 0 筆;把第一句 JSX 中文從中間斷開 → 只紅那一行;接回去 → 0 筆
    const middleOfSentence = (text) => {
      const sf = ts.createSourceFile('real.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      let at = -1
      const visit = (n) => {
        if (at >= 0) return
        const found = ts.isJsxText(n) ? n.text.search(/[\u4e00-\u9fff]{4}/) : -1
        if (found >= 0) at = n.pos + found + 2
        else ts.forEachChild(n, visit)
      }
      visit(sf)
      return at
    }
    for (const kind of [/^[^.]+\.stories\.tsx$/, /\.anatomy\.stories\.tsx$/, /\.principles\.stories\.tsx$/]) {
      const real = all.filter((f) => kind.test(f.split('/').pop())).map((f) => ({ file: f, text: readFileSync(join(root, f), 'utf8') })).map((r) => ({ ...r, at: middleOfSentence(r.text) })).find((r) => r.at > 0)
      expect(Boolean(real), `R16 真檔 ${kind} 找得到中文句子`)
      if (!real) continue
      const { file: f, text, at: cut } = real
      const lines = (t) => checkSentenceLineBreak(f, t).map((h) => h.line).join()
      const line = String(text.slice(0, cut).split('\n').length + 1)
      const broken = lines(`${text.slice(0, cut)}\n        ${text.slice(cut)}`)
      expect(lines(text) === '', `R16 真檔 ${f.split('/').pop()} 現況 0 筆(實得 ${lines(text) || '0 筆'})`)
      expect(broken === line, `R16 真檔 ${f.split('/').pop()} 把句子從中間斷開 → 只紅 :${line}(實得 ${broken || '0 筆'})`)
    }
  }
  // R17(2026-12-28):圖說當欄位名稱用 —— 弄壞會紅、改用 Field 會綠;說明句、狀態名、✅ / ❌、不是欄位的東西 0 筆
  {
    const at = `${SRC}/components/Demo/demo.stories.tsx`
    const r17 = (jsx, name = at) => checkCaptionAsFieldName(name, `const V = () => (\n<div>\n${jsx}\n</div>\n)\n`).length
    for (const [why, jsx, want] of [
      ['圖說 = 控件的 aria-label', '<ExampleCaption>庫存狀態</ExampleCaption><Select aria-label="庫存狀態" />', 1],
      ['圖說包含 aria-label', '<ExampleCaption>出貨國家</ExampleCaption><Select aria-label="國家" />', 1],
      ['名稱後面帶括號說明', '<ExampleCaption>會議開始時間（可選到分鐘）</ExampleCaption><LiveDatePicker aria-label="會議開始時間" />', 1],
      ['括號裡有逗號照算', '<ExampleCaption>預約時間(今天盤點,暫停)</ExampleCaption><LiveDatePicker aria-label="預約時間" />', 1],
      ['控件外面多包一層', '<ExampleCaption>任務標籤</ExampleCaption>{/* 註解 */}<div className="w-40"><Combobox aria-label="任務標籤" /></div>', 1],
      ['控件沒有名稱、圖說很短', '<ExampleCaption>住宿日期</ExampleCaption><DatePicker.Range value={v} />', 1],
      ['同一個變數又當圖說又當名稱', '<ExampleCaption>{label}</ExampleCaption><Rating aria-label={label} />', 1],
      ['手寫的淡色小字', '<span className="text-caption text-fg-muted">音量</span><Slider aria-label="音量" />', 1],
      ['修好:Field + FieldLabel', '<Field><FieldLabel>庫存狀態</FieldLabel><Select /></Field>', 0],
      ['說明句', '<ExampleCaption>到期日可輸入 2026-04-02。</ExampleCaption><DatePicker aria-label="到期日" />', 0],
      ['操作說明(有逗號)', '<ExampleCaption>在選單搜尋，勾選後保留關鍵字</ExampleCaption><Combobox aria-label="標籤" />', 0],
      ['❌ 開頭', '<ExampleCaption warn>❌ 專案代號</ExampleCaption><LinkInput aria-label="專案代號" />', 0],
      ['狀態名,控件另有名稱', '<ExampleCaption>已停用</ExampleCaption><Slider aria-label="亮度" />', 0],
      ['圖說在控件後面', '<Slider aria-label="音量" /><ExampleCaption>音量</ExampleCaption>', 0],
      ['後面不是欄位', '<ExampleCaption>審查人員</ExampleCaption><Avatar alt="審查人員" />', 0],
      ['一般粗細的主要文字(產品裡的標題)', '<h4 className="text-body-lg">庫存狀態</h4><Select aria-label="庫存狀態" />', 0],
    ]) expect(r17(jsx) === want, `R17 ${why} → ${want} 筆(實得 ${r17(jsx)})`)
    expect(r17('<ExampleCaption>庫存狀態</ExampleCaption><Select aria-label="庫存狀態" />', `${SRC}/components/Demo/demo.tsx`) === 0, 'R17 不是 story 檔 → 0 筆')
    // 真檔兩面:現況 0 筆;把第一個真的欄位標籤換成圖說 → 剛好多 1 筆
    const f = `${SRC}/components/SelectMenu/select-menu.stories.tsx`
    const real = readFileSync(join(root, f), 'utf8')
    const broken = real.replace(/<Field className="max-w-xs">\s*<FieldLabel>庫存狀態<\/FieldLabel>/, '<ExampleGroup><ExampleCaption>庫存狀態</ExampleCaption>')
    expect(checkCaptionAsFieldName(f, real).length === 0, 'R17 真檔 select-menu.stories.tsx 現況 0 筆')
    expect(broken !== real && checkCaptionAsFieldName(f, broken).length === 1, 'R17 真檔把欄位標籤換回圖說 → 1 筆')
  }
  return { ok, fails }
}

// ═══════════════════════════════════════════════════════════════════════════

function main() {
  const args = process.argv.slice(2)
  const rootArg = args.find((a) => a.startsWith('--root='))
  const root = rootArg ? resolve(rootArg.slice('--root='.length)) : SCRIPT_ROOT
  try {
    if (args.includes('--selftest')) {
      const { ok, fails } = runSelftest(root)
      if (fails.length) {
        console.error('✗ tutorial-page-invariant --selftest 失敗:')
        for (const f of fails) console.error(`  ✗ ${f}`)
        process.exit(1)
      }
      console.log(`✓ tutorial-page-invariant --selftest:${ok.length} 題全過`)
      for (const o of ok) console.log(`  · ${o}`)
      return
    }
    const { hits, scanned } = scanTree(root)
    if (hits.length) {
      console.error(`✗ 教學頁繞過共用元件、手寫段落與規則間距,中文句子中間換行,或圖說當欄位名稱用 ${hits.length} 處(stories-helpers/examples/tutorial-page.tsx;category-templates.md「教學框的間距與標題」):`)
      for (const h of hits) console.error(`  ${h.rule} ${h.file}:${h.line}  ${h.message}`)
      process.exit(1)
    }
    console.log(`✓ tutorial-page-invariant:${scanned.principles} 個設計原則頁 + ${scanned.patternPages} 個 Tokens / Patterns 文件頁都由共用教學頁元件組成,段落 / 規則間距沒有手寫,文件樣式只有一份,中文句子中間沒有換行,沒有圖說當欄位名稱用(掃 ${scanned.files} 檔)`)
  } catch (error) {
    if (error instanceof InstrumentError) {
      console.error(`INSTRUMENT-FAIL tutorial-page-invariant:${error.message}`)
      process.exit(2)
    }
    throw error
  }
}

if (isDirectRun(import.meta.url)) main()
