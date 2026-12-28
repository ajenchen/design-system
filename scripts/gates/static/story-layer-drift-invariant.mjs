#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#Submit Button 狀態 「**新建**(Create) | **不看填了沒、填對沒,一律 enabled**」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#該用 token 「是「並列/區塊/chrome/header→content/content→action 的 macro 結構間距、規則說該縮放」→ 用 token」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則:一段話 + 五條 「頁面上的卡片 / 示範框裡 = `loose`」
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#列的上下留白 「字級 + 上下留白一起給,以零件自組的列一律用它」
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#可以調的地方 「裸的 `var(--field-px)` 是欄位控件的左右,不是列的」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「| 3 設計原則 | `*.principles.stories.tsx` |」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#範例小工具只有一個住所 「範例與共用小工具的文字只用 DS 的字級、行高與字距 class，不寫任意值。」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#範例小工具只有一個住所 「說明用的標題、段落、清單、表格、標籤與附註一律用共用小工具，頁面不自己寫它們的樣式。」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「為了測極限才有的情境」
 * @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#側欄的數量徽章 「一個側欄只用**一種**數量徽章」
 * @implements packages/design-system/src/components/OverflowIndicator/overflow-indicator.spec.md#邊界案例 「**前面一定有東西**」
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「**字色由樣式給**:說明與標籤不另外配 `text-fg-muted` / `text-fg-disabled`」
 * @gate-contract
 *   保證: DS 的 story 三層(展示 / 設計規格 / 設計原則,不含 test-only 夾具)不會「新增」四種範例層漂移 ——
 *         (a) 新建表單停用主送出鈕、(b) 寫死間距、(c) 用 div / p 做標題、(d) DS 沒有的字級 / 顏色 class(含任意字級 text-[Npx]);
 *         (d) 連行高與字距一起看(DS 清單以外的 leading-* / tracking-*);
 *         (f) 頁面不自己寫說明文字的樣式(標題 / 段落 / 清單 / 表格 / 附註一律用共用小工具,不替它另外配淡色),同一份棘輪;
 *         每檔每條規則的命中數(含兩種放行標記本身)不得高於 scripts/data/story-layer-drift-baseline.json(棘輪);
 *         (e) 列裡有頭像 / 名字零件的列不寫死上下留白、左右不借欄位的 --field-px(不進棘輪、標記不放行);
 *         (d) 也看範例共用小工具(stories-helpers/**\/*.tsx),同樣不進棘輪;
 *         給讀者看的範例用到的私有檔(元件夾裡 `_` 開頭的 .tsx)跟展示層同一套,一樣進棘輪;
 *         (g) 給讀者看的範例不以極端狀況為題、同一個側欄不混兩種徽章、「+N」不單獨擺(不進棘輪、標記不放行);
 *         (h) 框住示範的外框不寫死內距(不進棘輪;@layout-space-magic-ok 有理由才放行)。
 *   紅: 任一檔任一規則比基準多、新檔有命中、基準比 merge-base 實測寬或格式不合、CI 裡數字變少卻沒收緊基準、有任何一處 (e)、(h) 或小工具的 (d) → 指名 file:line 並 exit 1;
 *       --selftest 以 82f24938 原版 Rating 與合成新檔證明四條規則各自在指定行紅(細則見下)。
 *   綠: 命中數不高於基準時綠;乾淨的合成檔與合法標記 0 筆;純靜態(TypeScript AST + 既有分類器)、不讀時間、不開瀏覽器,
 *       同一份工作樹重複跑結果相同;掃到 0 檔、儀器讀不到、找不到可比對的 base(本機沒有 origin/main 也算)= 儀器失效(exit 2),
 *       不讀成通過。
 *
 *   (以下細則是上面三句的完整條文;@gate-contract 檢查只讀開頭 2000 字,所以摘要放前面 —— 2026-10-07 CI gate-control-group 抓到
 *    細則把「綠」擠到 2000 字之後)
 *   保證細則: DS 的 story 三層(packages/design-system/src/**\/*.stories.tsx;story-rules.md「三層定位」:展示 / 設計規格 / 設計原則,
 *         不含標 tags:['test-only'] 的自動化夾具 story)不會「新增」Rating 送出評分範例曾有的四種漂移,每檔每條規則的命中數不得高於
 *         scripts/data/story-layer-drift-baseline.json(棘輪;新檔任何一筆都算新增)。各層適用的規則(2026-10-01 起;理由見下方「範圍」):
 *         展示層 / 設計原則層 = 四條全收;設計規格層(*.anatomy)= (a)(c)(d),(b) 只收上下疊的大距離(量測矩陣的版面本身是固定幾何)。
 *         設計原則層裡「刻意示範的 ❌ 寫法本身」可在該行或正上方只有註解的一行寫 `@story-counter-example: 理由`(≥ 6 字)放行;
 *         同一個標記寫在展示層 / 設計規格層不算數(那兩層的範例會被照抄),理由太短也不算數;放行的反例標記本身也進棘輪
 *         (每檔只准往下,新增一個要隨基準檔一起送審);`@layout-space-magic-ok:` 放行的寫死間距同樣進棘輪(2026-10-06 起,每個被放行的字一筆,
 *         分類器本來就放行的 micro 行不算)。標記與逃生口都只認**註解裡**的字(TypeScript 註解範圍,不是整行字串比對),理由數 code point:
 *         字串屬性裡的標記不算、「{/* 標記 *\/}<div …>」只放行自己那一行(不連帶下一行)、`@layout-space-magic-ok:` 沒寫理由(< 6 字)不算:
 *         (a) 新建表單的主送出鈕被停用 —— 表單的送出鈕(`type="submit"`、在 `<form>` 裡,或停用條件讀的正是某個控件 `value=` 綁的值)
 *             寫成 `<Button variant="primary" disabled={條件}>`,且條件不是 useFormValidation 自己的送出狀態;
 *             spec 明文的兩種例外(更新類 / 需要填的欄位只有一個 —— 2026-11-17 前綁 agent-panel.spec.md 的對話輸入盒)要逐行或整檔寫 `@submit-intent: update|composer — 理由`;
 *         (b) 寫死的間距(gap / p / m 家族的任何數字刻度、[Npx|rem|em] 任意值、inline style 的 gap / padding* / margin* 字面值),
 *             判法與 check_layout_space_magic_numbers.sh 同一套:utility-registry 的 micro 幾何分類器(直接呼叫 hooks/lib/_micro_geometry.sh)、
 *             分隔線與 `@layout-space-magic-ok:` 照舊放行;
 *         (c) 用 <div> / <p> 做標題(標題字級 + 加粗字重、只有文字、沒被截斷,而且後面接著它要當標題的區塊;不論排成幾行),
 *             typography.spec.md「視覺標題 ≠ 語義標題（一律用 `h1–h6`」;
 *         (d) DS 字級 token 裡沒有的 text-* 字級 class —— 允許集合從 typography.css 的 @utility 讀,Tailwind 預設字級從 tailwindcss/theme.css 讀;
 *             2026-10-20 起另收:設計原則層寫死的任意字級 text-[Npx|rem|em](typography.spec.md「font-size 由 text-{role} token 決定,
 *             不可繞過」;2026-10-21 起展示層也收(r1b TV-05:TreeView「拖曳重排」的移動紀錄寫死 11px,本條原本看不到);
 *             2026-12-22 起設計規格層與 stories-helpers 也收)、不在 utility-registry `typography.allow` 裡的 leading-* / tracking-*
 *             (2026-12-22 起,例 leading-none / tracking-wider),以及 DS 顏色家族裡不存在的顏色 class(例 text-fg-primary:字幹是 DS 顏色家族、全名卻不是
 *             任何 @theme --color-*,不產生 CSS,畫面靜默落回繼承色)—— 顏色集合從 tokens 的 @theme 讀,不寫死清單。
 *   紅細則: 任一檔任一規則的命中數高於基準、或新檔有命中 → 印出新增命中的 file:line 並 exit 1;基準本身比 merge-base 寬
 *       (用同一支儀器量 base 那棵樹,任一檔任一規則基準記的數字高於 base 實測:數字一致的手改加額度、替新檔預留)→ exit 1;
 *       基準格式不合(count ≠ hits、指紋不是 12 碼十六進位、替不在範圍的檔記數字)→ exit 1;找不到可比對的 base → 儀器失效
 *       (CI 與本機同一條:本機只認 origin/main,不退回本地 main 分支或 HEAD —— 跟自己比,「基準不得比 base 寬」永遠成立);
 *       CI 裡任一格比基準少而基準沒在同一個 PR 收緊 → exit 1(2026-10-06:否則合併後下一個無關 PR 會因「基準比 base 寬」誤紅、指名錯的 PR);
 *       --selftest 以 82f24938 原版
 *       rating.stories.tsx(fixture 以 git blob id 驗明正身)證明 (a)(b)(c) 各自在原本那幾行紅,以合成新檔證明四條規則各在指定 file:line 紅;
 *       註記不合法(未知 intent、沒寫理由、檔案根本沒呼叫 useFormValidation 卻用 hook 狀態當理由)必須仍紅;基準檔被手改成數字對不上 → 紅;
 *       同一顆鈕 / 同一行標題的兩面對照:加上 type="submit" / 包進 <form> / 停用條件讀控件的 value → (a) 紅;後面接元件 → (c) 紅;
 *       同一段漂移從 test-only story 搬到給人看的 story → 紅;
 *       分層兩面:同一段漂移放進設計原則層 → 四條紅、放進設計規格層 → (a)(c)(d) 紅((b) 只收上下疊的大距離:互動檢視的 gap-6 → 紅,並排、矩陣列、token → 0 筆);
 *       `@story-counter-example:` 搬到展示層 / 設計規格層、理由太短、與命中行之間隔了一行非註解 → 仍紅並說明;
 *       2026-10-01 掃除前的真檔(a89b6610 的 command.principles / hover-card.anatomy,fixture 以 git blob id 驗明正身)
 *       在原本那幾行紅((b) :21 :25 :39 :60 + (d) :74;(c) :38 :96),對已提交的基準比都是新增;
 *       `@story-counter-example` 綁的兩句 canonical 原文(story-rules.md「三層定位」表第 3 列、category-templates.md「正反例放在哪裡」的「正反例只在設計原則頁並列」;以原文比對,見 COUNTER_EXAMPLE_SOURCES)
 *       任一句不見了 → 儀器失效;helper 的 `<div 標題字級 加粗>{title}</div>{children}` → (c) 紅(後面接 `{note}` 文字 → 0 筆)。
 *   綠細則: 命中數不高於基準時綠(數字變少允許,會提示收緊基準);乾淨的合成檔(用 token、h1–h6、hook 送出狀態、合法註記、
 *        側欄 chrome 的 workspace brand span(sidebar.spec.md「Chrome 內的 text element:統一 typography」)、列裡的名稱 + 說明、截斷的列標籤、批次操作鈕)0 筆;
 *        test-only story(與只被它用到的模組層小元件)裡的同一段漂移 0 筆;設計規格層裡並排的與小的寫死間距 0 筆;
 *        設計原則層四條漂移各自帶合法 `@story-counter-example:`(正上方或同一行)0 筆;
 *        重建後的 Rating 展示檔 (a)(c)(d) 0 筆、(b) 最多只剩與 field.stories.tsx CreateProjectForm 逐字相同的那一行表單底列(待拍板,見待辦總帳);
 *        掃到 0 檔、任一層 0 檔、字級集合讀不到、分類器叫不起來 = 儀器失效(exit 2),不讀成通過。純靜態(TypeScript AST + 既有 bash/python 分類器),
 *        不讀時間、不開瀏覽器,同一份工作樹重複跑結果相同。
 */
// ═══════════════════════════════════════════════════════════════════════════
// 展示層 story 漂移棘輪 —— 「Rating 送出評分流程」那一則範例的四種病,不准再長新的
// ═══════════════════════════════════════════════════════════════════════════
//
// 為什麼有這支(2026-09-30):Rating 的「送出評分流程」範例(82f24938 rating.stories.tsx:53-87)同時有:
//   新建情境卻把「送出評分」停用到給分為止(:78)、手刻卡片的寫死間距(:61 / :66 / :77)、用 <div className="text-body font-semibold">
//   當標題(:62);同檔「商品列表平均分」的手刻卡片也是同樣兩種(間距 :28 / :35 / :43,商品名 :37)。三件事各有 spec 明文,
//   卻沒有任何機械面看得到展示層 story:
//   check_layout_space_magic_numbers.sh 整個跳過 packages/design-system/src/;story hook 只認一串具名的壞形狀;
//   不存在的字級 class(text-body-sm)不會產生 CSS,畫面上靜默變成繼承字級。
//
// 範圍 = story 三層(story-rules.md「三層定位」)裡給人看的 story,各層收的規則不同(層由檔名決定,見 LAYERS):
//   · 展示層(*.stories.tsx)四條全收:展示層是「真實業務場景的產品範例」—— 消費者照抄的是這一層
//     (story-rules.md「範例最高準則」「整頁情境」)。
//   · 設計原則層(*.principles.stories.tsx)四條全收(2026-10-01 起;第一版不收):一則 UsageGuidance 的 ✅ / ❌ 範例組合
//     本身就是產品樣貌、同樣會被照抄;外框的 Rule / Section / Label 教學框跟展示層 patterns/action-bar.stories.tsx 的同一個 helper,
//     原則層不收就等於同一個 helper 有兩套間距語言。第一版不收的理由是「❌ 反例本身就可能是寫死的間距 / 停用的送出鈕」——
//     那種情形改由 `@story-counter-example: 理由` 逐行放行(只在本層有效),不再整層豁免:2026-10-01 掃除時原則層 906 筆命中裡
//     只有 4 筆是真正的反例本身,其餘全是教材外框與 ✅ 範例裡的漂移。
//   · 設計規格層(*.anatomy.stories.tsx)收 (a)(c)(d),(b) 只收上下疊的大距離:這一層是 6-canonical 版面(Overview 藍圖 / Inspector /
//     Color-Size-State 矩陣 / A11y),2026-10-01 逐筆盤過 2517 筆 (b) 命中全落在這些量測版面或 spec helper(Th / Td / TkVal / PropRow),
//     子節點有 ≥ 2 個 DS 元件的 36 行全是變體 / 狀態 / 尺寸矩陣列 —— 量測鷹架的固定幾何,不是產品組合;同一個切法已有先例:
//     check_story_invariants.sh R1(含 A.5 原生控件)2026-06-11 起豁免 anatomy。但「用 div 當標題」「不存在的字級」
//     「新建表單停用送出鈕」在規格頁一樣是錯的(盤到 hover-card.anatomy :38 :96、time-picker.anatomy :60 :121 四筆 div 標題)。
//     **上下疊的大距離例外**(2026-12-22,BL-826):一塊與一塊之間(控制列 ↔ 預覽 ↔ 藍圖、窄畫面疊起來的兩欄)不是量測鷹架,是版面 ——
//     整層不收時寫死了 200 多處,密度換了也不變。收的是「上下排(flex-col、單欄 grid)的 gap、gap-y、space-y、上下外距」而且比一般密度的
//     loose 大的固定值(值讀 layoutSpace.css);並排的 gap、矩陣列之間的小距離照舊是範例自己的排法。帶小標的區塊上下疊由 (f) 指到 ExampleStack。
//   · Tokens / Patterns 只有單檔展示(story-rules.md「Title 命名與顯示」),它們就是展示層,在範圍內。
//   · 範例用的私有檔(元件 / patterns / tokens 夾裡 `_` 開頭的 .tsx,2026-12-28 起):讀者看到的範例由它畫出來,規則跟展示層同一套、一樣進棘輪。
//     以前只掃 *.stories.tsx:同一段 `gap-[13px]` 寫在範例檔會紅,搬進旁邊的 `_x-demo.tsx` 就是綠的。
//     收不收看「誰用它」、不看檔名(lib/story-private-files.mjs 從每個範例檔給讀者看的部分追匯入):只被 test-only 範例用到的量測夾具不收
//     (同下一條),只被元件自己的程式用到的是出貨元件、不是範例,也不收。
//   · 標 tags:['test-only'] 的 story 不在範圍(連同只被它們用到的模組層小元件):story-rules.md「Technical probe visibility」
//     說它們只服務自動化、不進側欄與 Autodocs —— 讀者看不到、消費者不會照抄,掃進來只會逼閘的夾具去貼豁免(2026-10-01 收斂)。
//   · `@story-counter-example:` 為什麼只在設計原則層有效:只有原則層的本分是對照「❌ 錯的寫法」;展示層與規格層的範例會被照抄,
//     在那兩層標反例等於替漂移開後門 —— 那裡的標記照樣紅,並說明原因。
//
// 各條規則的判法(寫在這裡,不寫在別處):
//   (a) 只看「條件式」停用:`disabled={運算式}`。裸的 `disabled` / `disabled={true}` 是停用狀態的靜態示範(例:Button 自己的狀態表),
//       不是「表單的送出條件」,不在本條範圍。而且只看**表單的送出鈕**(form-validation.spec.md「Submit Button 狀態」那張表管的就是它),三種認法任一成立:
//       `type="submit"`;在 `<form>` 裡;停用條件讀的值正是某個控件 `value=` 綁的值(例:原版 Rating `value={rating}` +
//       `disabled={rating === 0}` —— 沒有 <form> 的假表單)。批次操作鈕「沒選東西時停用」(`disabled={selected.length === 0}`,
//       selected 不是任何控件的 value)不是表單送出,不算(2026-10-01 收斂:第一版把所有條件停用的主鈕都算進來)。
//       hook 送出狀態 = 運算式只由 `<x>.submitDisabled` / `<x>.isSubmitting`
//       (或解構出來的同名識別字)以 || 組成,**而且同一檔真的呼叫了 useFormValidation(** —— 只看名字就放行是代理(M37)。
//       例外只收 spec 明文的兩種,每種綁一句 spec 原文,原文不見了本閘當場儀器失效(例外沒有出處就不再是例外)。
//   (b) 偵測家族與 check_layout_space_magic_numbers.sh 的間距那一半相同(p/px/py/pt/pb/pl/pr/ps/pe/gap/space-x/space-y/m* 的數字
//       或 [Npx];另補 gap-x-N / gap-y-N —— 同一種寫死、hook 的 \b 切法看不到它們,分類器也永遠不會放行)。只數「class 字串」裡的字
//       (className 屬性、cn/clsx/cva 呼叫、名字帶 class 的變數或屬性),說明文字裡提到 `gap-2` 不算。2026-10-01 審查補洞:
//       任何位數的刻度(gap-100)、[Nrem] / [Nem] 任意值、inline style 的 gap / padding* / margin* 字面值、名字不帶 class 但字串
//       本身是一串版面 utility 的變數 / 物件值、任意值裡含中文的 class 字串。刻意不收(會誤判或另屬他題):text-[13px] 任意字級、
//       p-[12px_8px] 多值任意值、calc()、style={{ margin: '0 auto' }}。
//       2026-10-06 再補:`2xl:` 這類數字開頭的響應式前綴、className 裡夾一個中文字(直接的 class 位置不再看字串形狀)、
//       被 cn() / className 拿去用的單字常數(const pad = 'p-6')、[gap:12px] 任意屬性、style 物件的 as / satisfies / 括號、
//       放在常數裡或展開進來的 style 物件、樣板字串 `${24}px`、token 夾字面值 'var(--x) 24px'。
//       放行順序:分隔線元件(Separator / ButtonDivider)**自己的** class → 放行(2026-10-06 前是整行有這個字就整行放行,同一行
//       別的元素的 gap、分隔線上手寫的 mx-1 / h-6 都看不到;action-bar.spec.md「分隔線幾何」禁的正是後者);同行或正上方
//       「只有註解的一行」寫 @layout-space-magic-ok: → 放行(記進棘輪);該行所有間距字都在 utility-registry 的 gap_utilities 裡
//       → 交給 _micro_geometry.sh 分類器判,分類器說是 micro 才放行。
//       分類器不在這裡重寫一份:兩份一定會漂。設計規格層只收上下疊的大距離(見上方「範圍」)。
//   (c) <div> / <p>,className 同時有「標題級字級」(typography.css 裡字級 ≥ --font-body-size 的 @utility,不寫死清單)與加粗字重
//       (font-medium / semibold / bold / extrabold / black),內容只有文字或 {運算式}(沒有子元素;排成幾行都一樣 —— 2026-10-06 起
//       不再要求開頭結尾同一行,prettier 把文字放到自己那一行的寫法原本看不到)、沒有 role / aria-level。
//       標題是「替後面那一塊命名」的字,所以還要同時成立:
//         · 沒被截斷(truncate / line-clamp-* / text-ellipsis)—— 截斷的是塞在固定寬列槽裡的名稱(商品名、人名),是列的標籤;
//         · 同一層後面至少接一個「不是純文字」的兄弟(元件、控件、含子元素的區塊、helper 的 `{children}`),或它是 <section> 的第一個子節點 ——
//           後面只接說明文字、又不是區段開頭的是「名稱 + 說明」(item-anatomy 的 label / description:人名 + 職稱、
//           商品名 + 價格),不是標題。
//       不收 <span>:span 是行內文字槽 —— 標頭的 workspace brand 明文用 span + text-body-lg font-medium
//       (sidebar.spec.md「Chrome 內的 text element:統一 typography」),列裡的成員名、欄位標籤也是 span;<strong> 是強調語意,同樣不在範圍
//       (2026-10-01 收斂:第一版連 div / span 的列標籤與 chrome brand 都當標題,擋到 DS 自己的 canonical)。
//       <p> 2026-10-06 起收:段落語意的 p 不會同時是「標題字級 + 加粗 + 只有文字 + 後面接著它命名的區塊」,四個條件都成立的
//       p 就是畫成標題的段落(審查實例:field-control-group.principles 的「FieldGroup(垂直堆疊)」卡片標題);全樹實測只多 1 筆,當場修。
//   (d) class 字串裡的 text-<名> 若「長得像字級」卻不在 typography.css 的 @utility text-* 裡 → 命中。「長得像字級」= 名字以 DS 字級的
//       字幹開頭(h<數字> / body / caption / footnote,從 @utility 名字推出來)或是 Tailwind 預設字級(tailwindcss/theme.css 的 --text-*)。
//       顏色(text-fg-muted)、對齊(text-left)等不是字級,不會被誤判。
//       2026-10-20 擴充(教學頁稽核 T8 / T14):(d) 另收兩種「不產生 DS 該有的 CSS」——
//         · 任意字級 text-[13px] / text-[0.8rem](設計原則層 —— 教學頁的內文 / 說明 / 標籤;**2026-10-21 起展示層也收**(r1b TV-05):
//           那一層實測只有兩檔有任意字級(a6390356):TreeView「拖曳重排」的移動紀錄寫死 11px(真的漂移,改成 text-caption)與
//           item-anatomy.stories.tsx 的區塊圖標註(量測藍圖,57 筆記進棘輪)—— 原本以「幾乎全是量測藍圖」整層不收,真的漂移就跟著看不到(M37);
//           **2026-12-22 起設計規格層也收**:那一層當時以同一個理由留著不收,結果 18 檔手寫了四百多處 9 / 10 / 11 / 12px,同一種標籤在同一頁
//           就有兩種大小 —— 量測標註也是說明文字,字級一樣由 token 決定(typography.spec.md:14「不可繞過」)。元件真的寫 text-[10px]
//           的事實(Badge / OverflowIndicator)以資料寫在 token / sub / 物件值裡,不是這一頁文字的 class,不會命中);
//           text-[var(--x)] 這類任意顏色不算(那是顏色,不是字級);
//         · DS 顏色家族裡不存在的顏色:text- / bg- / border- / ring- / outline- / fill- / stroke- / divide- 後面的名字,字幹(第一段)
//           是 DS @theme --color-* 的字幹(fg / primary / error / surface …,從 tokens 的 css 讀),全名(去掉 /透明度)卻不是任何
//           --color-*。錨例:tabs.principles 的 text-fg-primary(4 處,be2f1324),border-border-muted(bulk-action-bar 兩處);
//         · 不在 utility-registry `typography.allow` 的 leading-* / tracking-*(2026-12-22):caption / footnote 行高固定、字距只有
//           tracking-shortcut 一個 role(typography.spec.md「line-height 覆蓋」「Letter-spacing」)。錨例:面板小標的 uppercase tracking-wider。
//       範例共用小工具(stories-helpers/**/*.tsx,非 story)同一份判斷、不進基準、沒有放行標記:小工具一處寫死,用到它的每一頁都跟著錯
//       (2026-12-22:anatomy-utils 有 7 行手寫字級,本閘只掃 *.stories.tsx,看不到)。
//   (f) 頁面自己寫說明文字的樣式(2026-12-22;user「一律全部換成文件樣式，確保樣式SSOT」)。說明文字的樣子只有一份(src/stories-helpers/document.css),
//       由共用小工具套上;頁面自己寫一段 <p className="text-body text-fg-secondary">,改正本時那一頁就不會跟著變。判斷式住
//       scripts/lib/document-text-hits.mjs,判的是「這段字是不是說明」,三層分開看:
//         · 每一層:原生 <table>(包在元件裡的不算)、帶 list-disc / list-decimal 的清單、10px 的標籤、
//           <p> 用 12px 淡色字(圖說 / 附註),<div> / <span> 用文件字級 + 淡色又自己寫上下距或最大寬;
//         · 每一層:原生 <pre>(→ DocPre),與直接套文件樣式的 class(document-*)—— 那些 class 只給共用小工具套;
//         · 每一層:好幾則有標題的區塊(ExampleSection / TutorialRule …)上下疊,距離卻由外層盒子自己寫(flex-col + gap-* / space-y-*)→ ExampleStack;
//         · 每一層:說明 / 標籤小工具(DocText、SpecLabel、TutorialList)自己、或它裡面那幾個字,又另外配了 text-fg-muted / text-fg-disabled ——
//           字色由文件樣式給;比它更淡的只有圖說;
//         · 每一層:共用小工具的 className / style 自己寫粗細、字體、字級、行高、字距、字色或上下距(說明與標籤裡那幾個字的粗細、字體、字級、
//           上下距也算)—— 小標是 SpecLabel 的 strong、token 名與值是 mono,距離由 ExampleGroup / ExampleSection 給;寬度、排版、
//           對齊、換行、區塊外框(有底色或框線的標籤自己的內距)照寫(2026-12-22:標籤加粗 64 處、上下距 11 處,規格說頁面不寫、
//           小工具的說明卻准,本條當時只看原生標籤)。
//           表格格子裡那幾個字自己寫字體或粗細也算 —— 色票加 token 名是 TokenCell、整格是 token 名或值是 Td 的 mono;
//           格子裡寫標題或內文大字的是產品樣本,不算);
//         · 每一層:教學頁骨架(TutorialPage / TutorialSection / UsageSection / createTutorialRule 的規則)底下沒寫 class 的 <ul> / <ol>,與頁、
//           段落底下沒寫 class 的 <p>(2026-12-22:沒寫 class 不是沒問題 —— 字級落回 14,旁邊的清單是 16;裡面裝著元件的句子也算);
//         · 每一層:圖說(ExampleCaption)開頭就要讀者操作或比較(點 / 按 / 拖 / 試著 / 切換 / 比較 / 滑過 / 移開 / 用 Tab / 選擇)→ 內文,寫進 note 或 description。
//           圖說是貼著範例的淡色小字,只說「這是什麼」(2026-12-22:步驟那一則的操作說明貼在最後一步底下,看起來像那一步的說明);
//         · 設計規格頁與 tokens / patterns 的說明頁:整頁就是說明 —— 裸的 <p>、帶 text-h1–h6 的標題、直接裝著字的 <div> 都算;
//         · 設計原則頁:帶 text-h1–h6 的標題、共用小工具裡裸的 <p>;
//         · 展示頁:標題與內文多半是產品畫面自己的字,不收。
//       不算說明(正當寫法):包在別的元件裡(卡片、對話框、選單 …)、包在自己畫了框或底色的盒子裡、裡面裝著元件的句子(元件的行內示範)、
//       會朗讀的狀態字(aria-live / role)、單行截斷的列標籤、同一塊裡還有內文的小字(標題 + 內文 + 時間)。
//       判成說明、其實是範例裡產品畫面自己的字 → 該行或正上方的註解寫 `@story-product-text: 它是哪個畫面的什麼字`(理由 ≥ 6 字);
//       放行的數字記在基準、只准往下。
//       看不出來、只能靠人看的:緊貼元件的一個 <span>(「尚未評分」是產品的字,「預設」是標籤,長得一模一樣)—— 不收。
//   (h) 框住示範的外框寫死內距(2026-12-23,BL-873)。設計規格層的 (b) 只收上下疊的大距離,外框的四邊看不到,結果 15 檔手寫了 p-3 / p-4 / p-5 / p-6
//       四種內距。三層都看:同一個元素的 className(cn()、樣板字串、同檔的常數都併進來)同時有 1px 的 border、rounded-*,與寫死 12px 以上的
//       內距(p / px / py / pt / pb / pl / pr …)→ 紅。距離照 layoutSpace.spec.md 總原則 ③ 第 1 條:四邊 --layout-space-loose,最上面是文字時
//       上方 --layout-space-tight。不進基準:全樹 0 筆起算。
//       bg-canvas 的預覽台(檢閱器把元件擺中間)也是示範框,一起量;展開的浮層要位置的,那一邊寫理由放行。
//       不算外框:border-2 的虛線(放大的結構圖,內距是圖的一部分)。
//       同樣形狀、其實是一列或一個色樣的,該行或正上方只有註解的一行寫 @layout-space-magic-ok: 理由(≥ 6 字)。
//       看不到:inline style 的 padding、從別檔匯入的 class、包在元件裡的框。
//   反例標記(設計原則層):每一條規則的命中都先看「該行,或正上方只有註解的一行」有沒有 `@story-counter-example: 理由`
//       (與 @layout-space-magic-ok 同一種位置語意;理由 ≥ 6 字)。原則層 + 合法 → 不算命中(統計列為「放行的反例」);
//       不在原則層、或理由太短 → 照算命中,並在說明裡講為什麼標記不算數。
//
// 棘輪:scripts/data/story-layer-drift-baseline.json 記每檔每條規則的命中數(count)與每筆命中的指紋(hits,只拿來指出「哪一行是新的」),
//   外加三格「被標記放行」的數字:設計原則層的反例標記、@layout-space-magic-ok 逃生口(2026-10-06 起)、@story-product-text(2026-12-22 起);
//   比 base 多不算放寬,列進 review。
//   判定只看 count:目前 > 基準 → 紅;新檔 = 基準 0。數字變少:本機只提示,**CI 裡紅**(同一個 PR 要跑 --write-baseline 收緊,
//   否則鬆的基準合併後,下一個無關 PR 的 base 比對會誤紅 —— 2026-10-06 審查「延遲誤紅」)。`--write-baseline` —— **CI 永遠不跑它**
//   (2026-10-01 審查:數字彼此一致的手改原本整套放行 → 現在另外對 merge-base 實測:PR 用 origin/<GITHUB_BASE_REF>、main 上的 push 用 HEAD^、本機用 origin/main,
//   `--base=<ref>` 可明確指定;比的是「同一支儀器量 base 那棵樹」而不是 base 的基準檔,偵測規則變寬時兩邊一起變,不會誤紅;
//   base 的基準檔還沒列的規則 = 這次變更引入的,以這次提交的數字當起點、合併後才開始守,2026-12-22)
//   (meta-test 斷言 ci.yml 與 package.json 都沒有這個旗標)。指紋 = sha256(規則 + 該行去頭尾空白 + 命中字)前 12 碼;行被改寫過
//   但數字沒增加時照樣綠,只在數字增加時拿來把新增的那幾行挑出來(被改寫過的舊行也會一起列出,標「以下含改寫過的舊行」)。
//
//   node scripts/gates/static/story-layer-drift-invariant.mjs                  判定(exit 0 綠 / 1 新增漂移 / 2 儀器失效)
//   node scripts/gates/static/story-layer-drift-invariant.mjs --selftest       對照組(見 @gate-contract)
//   node scripts/gates/static/story-layer-drift-invariant.mjs --list           列出目前全部命中(給下一批修漂移用),不判定
//   node scripts/gates/static/story-layer-drift-invariant.mjs --write-baseline 重寫基準(只在人工確認後本機執行;CI 永不執行)
//   判定邏輯在 runCli({ repo, argv, env }) —— meta-test 在臨時 git repo 裡端到端呼叫它,再真的 `node` 一次驗進入點。
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, globSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentTextHits } from '../../lib/document-text-hits.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { isPrivateFile, storyPrivateFiles } from '../../lib/story-private-files.mjs'
import { createGitPathReader } from '../../lib/git-path-at-rev.mjs'
import { rowPartIssues, utilityBase } from '../../lint-ds-internal-imports.mjs'

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const SELF = 'scripts/gates/static/story-layer-drift-invariant.mjs'
export const BASELINE_PATH = 'scripts/data/story-layer-drift-baseline.json'
export const SCOPE_GLOB = 'packages/design-system/src/**/*.stories.tsx'
/** (d) 另看的範例共用小工具(不是 story;*.stories.tsx 已在 SCOPE_GLOB) */
export const HELPER_GLOB = 'packages/design-system/src/stories-helpers/**/*.tsx'
export const RATING_STORY = 'packages/design-system/src/components/Rating/rating.stories.tsx'
/** 82f24938 的原版 rating.stories.tsx(「送出評分流程」還在的那一版),逐位元組 = git blob 2ace2c8f。 */
export const RATING_BEFORE_FIXTURE = 'scripts/test-fixtures/story-layer-drift/rating.stories.82f24938.tsx.txt'
/** be2f1324 的 tabs.principles(2026-10-20 教學頁稽核 T14:text-fg-primary 四處,不是 DS 顏色、不產生 CSS) */
export const TABS_STORY = 'packages/design-system/src/components/Tabs/tabs.principles.stories.tsx'
export const TABS_BEFORE_FIXTURE = 'scripts/test-fixtures/story-layer-drift/tabs.principles.be2f1324.tsx.txt'
export const TABS_BEFORE_BLOB = '559fbae8de8859a0ee79aa7ec4b8f9ebfe35c828'
export const RATING_BEFORE_BLOB = '2ace2c8f1a8710c8d215f7602c7feb7a3ff518d7'
/** 重建後 Rating 唯一剩下的 (b) 命中:與 CreateProjectForm 逐字相同的表單底列(待拍板,見待辦總帳)。 */
export const CANONICAL_FORM_FOOTER = 'packages/design-system/src/components/Field/field.stories.tsx'
/**
 * 2026-10-01 擴大範圍的對照組:掃除前(a89b6610)的兩支真檔,逐位元組 = 各自的 git blob。
 * 以真實路徑分析時必須在原本那幾行紅(設計原則層四條全收、設計規格層的 (b) 只收上下疊的大距離),對已提交的基準比都是新增。
 */
export const LAYER_BEFORE_FIXTURES = Object.freeze([
  {
    story: 'packages/design-system/src/components/Command/command.principles.stories.tsx',
    fixture: 'scripts/test-fixtures/story-layer-drift/command.principles.a89b6610.tsx.txt',
    blob: 'a65c58f38eed3769be5e723be3e9e77c1d2ae232',
    expected: ['hardcoded-spacing@21:gap-12', 'hardcoded-spacing@25:space-y-1', 'hardcoded-spacing@39:mt-3', 'hardcoded-spacing@60:gap-12', 'unknown-typography@74:text-xs', 'document-text@74:<pre>'],
  },
  {
    story: 'packages/design-system/src/components/HoverCard/hover-card.anatomy.stories.tsx',
    fixture: 'scripts/test-fixtures/story-layer-drift/hover-card.anatomy.a89b6610.tsx.txt',
    blob: 'f2e3badfd6604a21ad5dafecd95928882a2c6bbb',
    expected: [
      'hardcoded-spacing@27:gap-10', 'div-heading@38:<div text-body font-medium>', 'document-text@51:<table text-caption>', 'document-text@60:<p text-footnote text-fg-muted mt-3>', 'document-text@68:<table text-caption>',
      'hardcoded-spacing@85:gap-8', 'div-heading@96:<div text-body font-medium>', 'document-text@127:<table text-caption>', 'document-text@147:<h3 text-h5 mb-2>', 'document-text@148:<p>',
    ],
  },
])

export const RULE_IDS = Object.freeze(['primary-submit-disabled', 'hardcoded-spacing', 'div-heading', 'unknown-typography', 'document-text'])
export const RULES = Object.freeze({
  'primary-submit-disabled': {
    label: '(a) 新建表單的主送出鈕被停用',
    owner: 'packages/design-system/src/components/Field/form-validation.spec.md「不看填了沒、填對沒,一律 enabled」與「❌ 對 Create form 用 disabled-until-dirty Submit button」',
    fix: '送出鈕不看填了沒、填對沒,一律可按,按下時由 useFormValidation 驗證並把焦點帶到第一個錯誤(同 field.stories.tsx CreateProjectForm);需要填的欄位只有一個(唯一擋住的是空白)→ useFormValidation 的 soleRequiredField + disabled={form.submitDisabled}(同 empty.stories.tsx SprintBacklog);不經 hook 的更新類 / 單一欄位,在該行正上方寫 {/* @submit-intent: update|composer — 理由 */}',
  },
  'hardcoded-spacing': {
    label: '(b) 寫死的間距',
    owner: 'packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md「常見誤解」的「❌ 元素間 gap 硬寫」+「該用 token(縮放)vs 刻意固定(magic number 合法)的邊界」段(設計規格層只收上下疊的大距離)',
    fix: '改用 gap-/p-/m-[var(--layout-space-tight|loose|bottom)];刻意固定的 micro 值在該行正上方寫 {/* @layout-space-magic-ok: 理由 */}(同 check_layout_space_magic_numbers.sh)',
  },
  'div-heading': {
    label: '(c) 用 div / p 做標題',
    owner: 'packages/design-system/src/tokens/typography/typography.spec.md「視覺標題 ≠ 語義標題（一律用 `h1–h6`」',
    fix: '改用 <h1>–<h6>,字級與字重 class 照舊(它若其實是列的名稱 / chrome 的文字,就用 span 或對應的 DS 元件,不是標題)',
  },
  'unknown-typography': {
    label: '(d) DS 沒有的字級 / 行高 / 字距 / 顏色 class',
    owner: 'packages/design-system/src/tokens/typography/typography.css(@utility text-*)+ typography.spec.md「token 決定，不可繞過」+ tokens/utility-registry.json(typography.allow)+ tokens 的 @theme --color-*',
    fix: null, // 由載入的字級集合動態產生(不手寫清單)
  },
  'document-text': {
    label: '(f) 頁面自己寫說明文字的樣式',
    owner: 'packages/design-system/ds-canonical/rules/story-rules.md「範例小工具只有一個住所」+ typography.spec.md「文件樣式」(正本 src/stories-helpers/document.css)',
    fix: '改用上面點名的共用小工具(設計規格頁從 stories-helpers/anatomy/anatomy-utils 匯入,其他頁從 stories-helpers/examples/tutorial-page 與 example-captions),不傳字級 / 顏色 / 上下距;這段字若其實是產品畫面的內容,它應該在示範的元件或有框的畫面裡',
  },
})

/**
 * (a) 的兩種明文例外。每種綁一句 spec 原文:原文不見了 = 例外沒有出處 → 儀器失效(不默默繼續放行)。
 */
export const SUBMIT_INTENTS = Object.freeze({
  update: {
    spec: 'packages/design-system/src/components/Field/form-validation.spec.md',
    quote: '| **更新**(Update) | **disabled** | 使用者變更任何欄位(dirty) | 變更被還原回原值(pristine) |',
    meaning: '更新類表單:沒改就不用存,有變更才亮起來',
  },
  composer: {
    // 2026-11-17 起綁 form-validation.spec.md 的第三列(B13);之前綁 agent-panel.spec.md「AgentPromptInput 空值時送出鈕不可按」,
    // 那句現在改成指向這一列。名字 composer 照舊(DS 內既有標記不改字)。
    spec: 'packages/design-system/src/components/Field/form-validation.spec.md',
    quote: '| **需要填的欄位只有一個**,而且唯一擋住送出的原因是它沒有值(新建也算;這一列優先於「新建」) | **disabled** | 那個欄位有值 | 那個欄位沒有值(空白);格式、長度等其他條件一律不停用 |',
    meaning: '需要填的欄位只有一個、唯一擋住送出的是它沒有值:空白時送出鈕不可按(格式、長度等其他條件不停用)',
  },
})

/**
 * `@story-counter-example:` 只在設計原則層有效 —— 這條例外綁兩句 canonical 原文(同 SUBMIT_INTENTS):
 * 三層定位裡「設計原則層 = *.principles.stories.tsx」,以及「do/don't 對照只住在 principles、不放 showcase」。
 * 原文不見了 = 「只有原則層可以標反例」沒有出處 → 儀器失效(例外沒有出處就不再是例外)。
 */
export const COUNTER_EXAMPLE_SOURCES = Object.freeze([
  {
    spec: 'packages/design-system/ds-canonical/rules/story-rules.md',
    quote: '| 3 設計原則 | `*.principles.stories.tsx`',
    meaning: 'story 三層定位(「三層定位」表第 3 列):設計原則層 = *.principles.stories.tsx',
  },
  {
    spec: 'packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md',
    quote: "正反例只在設計原則頁並列",
    meaning: '✅ / ❌ 對照只住在設計原則層,不放展示層(「正反例放在哪裡」)',
  },
])

export class InstrumentError extends Error {}

const TEXT_WEIGHTS = new Set(['font-medium', 'font-semibold', 'font-bold', 'font-extrabold', 'font-black'])
/** (c) 收的元素:div,以及 2026-10-06 起的 p(審查:FieldControlGroup 用 <p className="text-body font-bold"> 當卡片標題,只認 div 看不到) */
const HEADING_SHAPED_TAGS = new Set(['div', 'p'])
const CLASS_CALLEES = new Set(['cn', 'clsx', 'cx', 'cva', 'twMerge', 'classNames'])
const CLASS_BINDING = /class|cls|styles?$/i
const SPACING_PREFIX = '(?:p|px|py|pt|pb|pl|pr|ps|pe|gap|gap-x|gap-y|space-x|space-y|m|mx|my|mt|mb|ml|mr|ms|me)'
// 數字刻度不限位數(gap-100 在 Tailwind v4 一樣產生 CSS)、任意值收 px / rem / em(2026-10-01 審查:gap-[1rem]、gap-100 原本看不到)
const SPACING_WORD = new RegExp(`^-?${SPACING_PREFIX}-(?:0\\.5|[1-9][0-9]*(?:\\.[0-9])?|\\[[0-9]*\\.?[0-9]+(?:px|rem|em)\\])$`)
/** inline style 裡的間距屬性(React style 物件的 key);值是非 0 的數字或帶長度單位的字串、而且沒讀 var(--…) → 寫死的間距 */
const STYLE_SPACING_PROP = /^(?:gap|rowGap|columnGap|padding|margin)(?:Top|Bottom|Left|Right|Inline|Block|InlineStart|InlineEnd|BlockStart|BlockEnd)?$/
/** inline style 裡的字級 / 行高 / 字距(2026-12-22:style={{ fontSize: 11 }} 原本整個看不到);字面值才算,讀 var(--…) 的不算 */
const STYLE_TEXT_PROP = /^(?:fontSize|lineHeight|letterSpacing)$/
/** Tailwind 任意屬性 [gap:12px] / [padding-top:1rem](2026-10-06 審查:原本整個看不到);讀 var(--…) 的不算 */
const ARBITRARY_SPACING_PROPERTY = /^\[(?:gap|row-gap|column-gap|padding|margin)(?:-[a-z]+)*:(?![^\]]*var\()[^\]]*[0-9](?:px|rem|em)[^\]]*\]$/
/** 名字不帶 class 的變數 / 屬性裡的字串,至少兩個字、而且有一個是版面 utility,才當 class 字串(一般資料字串不會這樣長) */
const LAYOUT_UTILITY = /^(?:[a-z0-9-]+:)*!?(?:flex|inline-flex|grid|inline-grid|block|inline-block|hidden|items-|justify-|content-|self-|place-|gap-|space-[xy]-|-?p[xytblrse]?-|-?m[xytblrse]?-|rounded|border|bg-|text-|font-|w-|h-|size-|min-|max-|overflow|relative|absolute|sticky|shrink|grow|basis-)/
/**
 * 設計規格層的 (b) 只收「上下疊、而且比一般密度的 loose 大」的固定距離(loose = instruments.looseMdPx,讀 layoutSpace.css):那是一塊與一塊之間,該讀 --layout-space-loose(兩塊各有小標 = × 2)、跟著密度走。
 * inline style 的 gap 看不出方向,只收明寫上下的屬性。
 */
const STACK_WORD = /^(gap|gap-y|space-y|my|mt|mb)-(?:([0-9.]+)|\[([0-9.]+)(px|rem|em)\])$/
const STACK_STYLE = /^style\.(?:rowGap|margin(?:Top|Bottom|Block|BlockStart|BlockEnd)):([0-9.]+)(px|rem|em)?$/
const inPx = (n, unit) => Number(n) * (unit === 'rem' || unit === 'em' ? 16 : 1)
function isStackDistance(token, looseMdPx, siblings) {
  const style = STACK_STYLE.exec(token)
  if (style) return inPx(style[1], style[2]) > looseMdPx
  const word = STACK_WORD.exec(token)
  if (!word || (word[2] ? Number(word[2]) * 4 : inPx(word[3], word[4])) <= looseMdPx) return false
  if (word[1] !== 'gap') return true
  return siblings.has('flex-col') || (siblings.has('grid') && ![...siblings].some((w) => /^grid-cols-(?!1$)/.test(w)))
}
const COUNTER_KEY = 'story-counter-example'
// (e) 列留白與頭像:判定只住 scripts/lint-ds-internal-imports.mjs 的 rowPartIssues(出貨給產品,那邊由 lint:imports 擋、可以逐行寫理由;這裡沒有出口)。
// (e) 第二種(2026-12-12,BL-456):列的左右借欄位控件的 --field-px(kind field-px)—— 錨例:item-anatomy.stories.tsx「Same-row consistency」兩則精簡列、circular-progress 原則頁載入列。
/** 基準裡「被 @layout-space-magic-ok 放行的寫死間距」那一格(2026-10-06 審查:逃生口原本無上限、不進棘輪,6 個字的理由就能放行任何新間距) */
const ESCAPE_KEY = 'layout-space-magic-ok'
/** 基準裡「標成產品畫面自己的字」那一格:(f) 判成說明、其實是範例畫面內容的那一行 */
const PRODUCT_TEXT_KEY = 'story-product-text'
const PRODUCT_TEXT_MARKER = `@${PRODUCT_TEXT_KEY}:`
const FINGERPRINT = /^[0-9a-f]{12}$/
const LAYOUT_ESCAPE = '@layout-space-magic-ok:'
/** (b) 的分隔線放行只認分隔線元件**自己的** class(2026-10-06 審查:原本整行有 Separator 字樣就整行跳過,同一行的 mx-1 / h-6、別的元素的 gap 都看不到) */
const DIVIDER_TAG = /^(?:Separator|ButtonDivider)$/
const COMMENT_ONLY = /^\s*(\/\/|\{?\/\*|\*)/ // 檔頭註記與 @submit-intent 用;反例標記 / 逃生口改看 TypeScript 的註解範圍(commentIndex)
const SUBMIT_MARKER = /@submit-intent:\s*([A-Za-z-]*)\s*(?:[—–]+|-{1,2})?\s*(.*)$/
const HOOK_STATE_TERM = /^(?:[A-Za-z_$][\w$]*\.)?(?:submitDisabled|isSubmitting)$/
const CLIPPED_TEXT = /^(?:truncate|text-ellipsis|line-clamp-\d+)$/
const COUNTER_MARKER = /@story-counter-example:\s*(.*)$/

/**
 * story 三層(story-rules.md「三層定位」)與各層收的規則。層由檔名決定;理由見檔頭「範圍」。
 * 改這張表 = 改閘的範圍:selftest 的分層兩面對照與 meta-test 會跟著驗。
 */
export const LAYERS = Object.freeze({
  showcase: Object.freeze({ label: '展示層', rules: RULE_IDS, counterExample: false }),
  principles: Object.freeze({ label: '設計原則層', rules: RULE_IDS, counterExample: true }),
  anatomy: Object.freeze({ label: '設計規格層', rules: RULE_IDS, stackSpacingOnly: true, counterExample: false }),
  private: Object.freeze({ label: '範例用的私有檔', rules: RULE_IDS, counterExample: false, readsAs: 'showcase' }),
})
export const layerOf = (rel) => (isPrivateFile(rel) ? 'private' : /\.anatomy\.stories\.tsx$/.test(rel) ? 'anatomy' : /\.principles\.stories\.tsx$/.test(rel) ? 'principles' : 'showcase')
export const ruleApplies = (rel, rule) => LAYERS[layerOf(rel)].rules.includes(rule)
/** tokens/ 與 patterns/ 的單檔頁:整頁就是說明,(f) 跟設計規格頁同一套 */
export const isDocumentPage = (rel) => /\/src\/(?:tokens|patterns)\//.test(rel)

// ── 字級集合(從 token 來源讀,不寫死)────────────────────────────────────────

export function loadTypography(repo = REPO) {
  const cssPath = join(repo, 'packages/design-system/src/tokens/typography/typography.css')
  if (!existsSync(cssPath)) throw new InstrumentError(`讀不到字級 token 來源 ${cssPath}`)
  const css = readFileSync(cssPath, 'utf8')
  const sizePx = new Map([...css.matchAll(/--font-([a-z0-9-]+)-size:\s*([0-9.]+)px/g)].map((m) => [m[1], Number(m[2])]))
  const utilityVar = new Map([...css.matchAll(/@utility\s+(text-[a-z0-9-]+)\s*\{\s*font-size:\s*var\(--font-([a-z0-9-]+)-size\)/g)].map((m) => [m[1], m[2]]))
  const body = sizePx.get('body')
  if (!body || utilityVar.size < 4 || [...utilityVar.values()].some((v) => !sizePx.has(v))) {
    throw new InstrumentError(`typography.css 解析失敗:--font-body-size=${body} / @utility text-* ${utilityVar.size} 個`)
  }
  const allowed = new Set(utilityVar.keys())
  const headingSizes = new Set([...utilityVar].filter(([, v]) => sizePx.get(v) >= body).map(([u]) => u))
  const stems = [...new Set([...allowed].map((u) => u.slice('text-'.length).replace(/-[a-z0-9]+$/, '').replace(/\d+$/, '\\d+')))]
  let themePath
  try { themePath = createRequire(join(repo, 'package.json')).resolve('tailwindcss/theme.css') } catch { throw new InstrumentError('讀不到 tailwindcss/theme.css(Tailwind 預設字級的來源)') }
  const tailwindScale = new Set([...readFileSync(themePath, 'utf8').matchAll(/--text-([a-z0-9]+):/g)].map((m) => `text-${m[1]}`))
  if (tailwindScale.size === 0) throw new InstrumentError('tailwindcss/theme.css 裡沒有任何 --text-* 字級')
  const shape = new RegExp(`^text-(?:${stems.join('|')})(?:-[a-z0-9]+)*$`)
  // DS 顏色(2026-10-20):tokens 底下所有 css 的 @theme 區塊裡的 --color-*(Tailwind 由它產生 text- / bg- / border-… 顏色 class)
  const colors = new Set()
  const walkCss = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walkCss(p)
      else if (name.endsWith('.css')) for (const m of readFileSync(p, 'utf8').matchAll(/@theme(?:\s+inline)?\s*\{([\s\S]*?)\n\}/g)) for (const c of m[1].matchAll(/--color-([a-z0-9-]+)\s*:/g)) colors.add(c[1])
    }
  }
  walkCss(join(repo, 'packages/design-system/src/tokens'))
  if (colors.size < 20 || !colors.has('fg-muted') || !colors.has('border')) throw new InstrumentError(`tokens 的 @theme --color-* 解析失敗(${colors.size} 個)`)
  const colorStems = new Set([...colors].map((c) => c.split('-')[0]))
  // 行高 / 字距(2026-12-22):只有 utility-registry 的 typography.allow 裡那幾個(token-allowlist 閘守它與 typography.spec.md 逐字相等)
  let settings
  try { settings = new Set(JSON.parse(readFileSync(join(repo, 'packages/design-system/src/tokens/utility-registry.json'), 'utf8')).typography.allow.filter((u) => /^(?:leading|tracking)-/.test(u))) } catch { settings = new Set() }
  if (!settings.has('leading-compact') || !settings.has('tracking-shortcut')) throw new InstrumentError('utility-registry.json 的 typography.allow 讀不到 leading-compact / tracking-shortcut')
  const isTypographyShaped = (word) => shape.test(word) || tailwindScale.has(word)
  /** 寫死的任意字級:text-[13px] / text-[length:13px] / [font-size:13px](可帶 /行高);text-[var(--x)] 是顏色,不算 */
  const isArbitraryFontSize = (word) => /^(?:text-\[(?:length:)?|\[font-size:)\d*\.?\d+(?:px|rem|em|%)?\](?:\/\S+)?$/.test(word)
  /** DS 沒有的行高 / 字距:leading-none / leading-[1.2] / tracking-wider */
  const isRawTextSetting = (word) => (/^-?(?:leading|tracking)-/.test(word) && !settings.has(word)) || /^\[(?:line-height|letter-spacing):(?!var\()[^\]]+\]$/.test(word)
  /** DS 顏色家族的字幹、全名卻不是任何 --color-*(不產生 CSS) */
  const isUnknownColor = (word) => {
    const m = word.match(/^(?:text|bg|border|ring|outline|fill|stroke|divide)-([a-z][a-z0-9-]*?)(?:\/\d+)?$/)
    if (!m) return false
    return colorStems.has(m[1].split('-')[0]) && !colors.has(m[1])
  }
  return {
    allowed,
    headingSizes,
    tailwindScale,
    stems,
    colors,
    isTypographyShaped,
    isArbitraryFontSize,
    isRawTextSetting,
    isUnknownColor,
    /** (d) 的判斷,story 三層與 stories-helpers 共用這一份 */
    isForeign: (word) => (isTypographyShaped(word) && !allowed.has(word)) || isArbitraryFontSize(word) || isRawTextSetting(word) || isUnknownColor(word),
  }
}

// ── micro 幾何:直接呼叫 hook 用的那一支分類器(不重寫第二份)──────────────────

const MICRO_SCRIPT = 'set -eo pipefail\n'
  + 'lib="$GOVERNANCE_CORPUS_ROOT/packages/design-system/ds-canonical/hooks/lib"\n'
  + 'source "$lib/_provider_paths.sh"\n'
  + 'source "$lib/_micro_geometry.sh"\n'
  + 'governance_filter_canonical_micro_geometry "$(cat "$1")" "$(cat "$2")"\n'
// 好幾個檔一次叫、分類器裡每個檔各自建 JSX 樹(governance_filter_canonical_micro_geometry_files)
const MICRO_FILES_SCRIPT = 'set -eo pipefail\n'
  + 'lib="$GOVERNANCE_CORPUS_ROOT/packages/design-system/ds-canonical/hooks/lib"\n'
  + 'source "$lib/_provider_paths.sh"\n'
  + 'source "$lib/_micro_geometry.sh"\n'
  + 'governance_filter_canonical_micro_geometry_files "$(cat "$1")"\n'

export function loadMicroPolicy(repo = REPO) {
  const registryPath = join(repo, 'packages/design-system/src/tokens/utility-registry.json')
  const policy = JSON.parse(readFileSync(registryPath, 'utf8'))?.spacing?.canonical_micro_geometry
  const gaps = policy?.gap_utilities
  if (!Array.isArray(gaps) || gaps.length === 0) {
    throw new InstrumentError('utility-registry.json 讀不到 spacing.canonical_micro_geometry.gap_utilities')
  }
  return { gaps: new Set(gaps) }
}

const microFailure = (r) => new InstrumentError(`micro 幾何分類器(_micro_geometry.sh)失敗:${r.error?.message ?? `exit ${r.status}`} ${String(r.stderr ?? '').trim().slice(0, 300)}`)

/**
 * 回傳「分類器判為**不是** canonical micro」的行號集合。分類器叫不起來 = 儀器失效(不是全放行、也不是全擋)。
 * 回傳的函式另帶 `.files(jobs)`:好幾個檔一次叫([{ text, lines }] → 每檔一個 Set,順序相同),每檔各自建樹。
 * 換成別的 classify(meta-test 的壞儀器)時沒有 `.files`,classifyBatch 就逐檔叫那一個 —— 壞儀器照樣傳到全樹掃描。
 * @param {string} text 整份檔案原文(分類器要看上下文)
 * @param {number[]} lines 1-based 候選行號
 */
export function microClassifier(repo = REPO) {
  const classify = (text, lines) => {
    if (lines.length === 0) return new Set()
    const dir = mkdtempSync(join(tmpdir(), 'story-layer-drift-'))
    try {
      const all = text.split('\n')
      writeFileSync(join(dir, 'payload'), text)
      writeFileSync(join(dir, 'candidates'), lines.map((n) => `${n}:${all[n - 1]}`).join('\n'))
      const r = spawnSync('bash', ['-c', MICRO_SCRIPT, 'story-layer-drift', join(dir, 'payload'), join(dir, 'candidates')], {
        encoding: 'utf8',
        env: { ...process.env, GOVERNANCE_CORPUS_ROOT: repo },
        maxBuffer: 16 * 1024 * 1024,
      })
      if (r.error || r.status !== 0) throw microFailure(r)
      return new Set(String(r.stdout).split('\n').filter(Boolean).map((row) => Number(row.slice(0, row.indexOf(':')))))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  classify.files = (jobs) => {
    const sent = jobs.map((job, at) => [job, at]).filter(([job]) => job.lines.length > 0)
    const out = jobs.map(() => new Set())
    if (sent.length === 0) return out
    const dir = mkdtempSync(join(tmpdir(), 'story-layer-drift-'))
    try {
      writeFileSync(join(dir, 'files.json'), JSON.stringify(sent.map(([job]) => ({ text: job.text, lines: job.lines }))))
      const r = spawnSync('bash', ['-c', MICRO_FILES_SCRIPT, 'story-layer-drift', join(dir, 'files.json')], {
        encoding: 'utf8',
        env: { ...process.env, GOVERNANCE_CORPUS_ROOT: repo },
        maxBuffer: 16 * 1024 * 1024,
      })
      if (r.error || r.status !== 0) throw microFailure(r)
      let parsed
      try { parsed = JSON.parse(String(r.stdout)) } catch { throw new InstrumentError('micro 幾何分類器(_micro_geometry.sh)沒有回傳 JSON') }
      if (!Array.isArray(parsed) || parsed.length !== sent.length) throw new InstrumentError(`micro 幾何分類器回傳 ${Array.isArray(parsed) ? parsed.length : '非陣列'} 份結果,送出 ${sent.length} 份`)
      sent.forEach(([, at], i) => { out[at] = new Set(parsed[i]) })
      return out
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  return classify
}

// ── 分析器(純函式:給檔名 + 原文 + 儀器,回命中)────────────────────────────

const isElement = (n) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
const openingOf = (n) => (ts.isJsxElement(n) ? n.openingElement : n)
const tagOf = (n) => openingOf(n).tagName.getText()
function attribute(node, name) {
  for (const a of openingOf(node).attributes.properties) if (ts.isJsxAttribute(a) && a.name.getText() === name) return a
  return null
}
function stringPieces(node) {
  const out = []
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) out.push(n.text)
    ts.forEachChild(n, visit)
  }
  if (node) visit(node)
  return out
}
// CJK 只在任意值 [...] 外才算「不是 class」:after:content-['註'] 是合法 class(2026-10-01 審查:一個這種字就讓整串 class 隱形)。
// 字首可以是數字:`2xl:gap-16` 是 Tailwind 的響應式前綴(2026-10-06 審查:一個 2xl: 字就讓整串 class 隱形)。
// 只用在「名字推出來的」綁定(class 名的變數 / 長得像 utility 的資料字串);直接的 class 位置(className 屬性、cn() 參數、
// 被拿去當 class 用的常數)不靠形狀判斷 —— 那裡的每個字都是 class,夾一個中文字也不該讓整串隱形。
const looksLikeClassList = (s) => {
  const words = s.trim().split(/\s+/).filter(Boolean)
  return words.length > 0 && words.every((w) => /^[!-]?[a-z0-9[@*]/i.test(w) && !/[　-鿿＀-￯]/.test(w.replace(/\[[^\]]*\]/g, '')))
}
const looksLikeUtilityList = (s) => {
  const words = s.trim().split(/\s+/).filter(Boolean)
  return words.length >= 2 && words.some((w) => LAYOUT_UTILITY.test(w))
}
const isClassAttribute = (attr) => /class/i.test(attr.name.getText())
const isClassCall = (call) => CLASS_CALLEES.has(call.expression.getText())
/**
 * 被拿去當 class 用的識別字:出現在 className 屬性運算式裡、或 cn()/clsx()/cva() 參數裡的識別字(2026-10-06 審查:
 * `const pad = 'p-6'` 再 `cn('flex', pad)` 原本看不到 —— 名字不帶 class、字串只有一個字,兩個名字規則都不收)。
 */
function classIdentifiers(sf) {
  const names = new Set()
  // 物件常數的哪一格被拿去當 class:className={note.small} → note → small;className={SIZE[size]} → SIZE → *(2026-12-22:
  // 只認整個識別字時,`const note = { small: 'text-[11px]' }` 看不到;整個物件都當 class 又會把同一物件裡當資料寫的 'text-[10px]' 算進來)
  const members = new Map()
  const collectIds = (n) => {
    if ((ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) && ts.isIdentifier(n.expression)) {
      const key = ts.isPropertyAccessExpression(n) ? n.name.text : ts.isStringLiteralLike(n.argumentExpression) ? n.argumentExpression.text : '*'
      members.set(n.expression.text, (members.get(n.expression.text) ?? new Set()).add(key))
    }
    if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) names.add(n.text)
    ts.forEachChild(n, collectIds)
  }
  const visit = (n) => {
    if (ts.isJsxAttribute(n) && isClassAttribute(n) && n.initializer && ts.isJsxExpression(n.initializer) && n.initializer.expression) collectIds(n.initializer.expression)
    if (ts.isCallExpression(n) && isClassCall(n)) for (const a of n.arguments) collectIds(a)
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return { names, members }
}
/** 字串所在的 class 位置:'direct'(className 屬性 / cn() 參數 / 被當 class 用的常數)、'named'(名字推出來的綁定)、null(不是 class) */
function classContextOf(node, classIds) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) return isClassAttribute(p) ? 'direct' : null
    if (ts.isCallExpression(p) && isClassCall(p)) return 'direct'
    if ((ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p) || ts.isParameter(p) || ts.isBindingElement(p)) && p.name) {
      if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) && classIds.names.has(p.name.text)) return 'direct'
      if (CLASS_BINDING.test(p.name.getText())) return 'named'
      if (ts.isPropertyAssignment(p)) {
        let holder = p.parent.parent
        while (holder && (ts.isAsExpression(holder) || ts.isSatisfiesExpression(holder) || ts.isParenthesizedExpression(holder))) holder = holder.parent
        const keys = holder && ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name) ? classIds.members.get(holder.name.text) : null
        if (keys && (keys.has('*') || keys.has(p.name.getText().replace(/^['"]|['"]$/g, '')))) return 'direct'
      }
      // 名字不帶 class 的變數 / 屬性(const rowLayout = 'flex flex-col gap-12'):字串本身長得像一串版面 utility 才算(2026-10-01 審查)
      return looksLikeUtilityList(node.text ?? '') ? 'named' : null
    }
    if (ts.isBlock(p) || ts.isSourceFile(p)) return null
  }
  return null
}
/** 字串屬於哪個元素的 class 屬性:分隔線元件自己的 class 由分隔線的幾何擁有(見 (b) 放行順序);同一個元素的字合起來才看得出上下疊還是並排 */
function ownerOf(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) {
      const opening = p.parent?.parent
      return opening && (ts.isJsxOpeningElement(opening) || ts.isJsxSelfClosingElement(opening)) ? opening : null
    }
    if (ts.isBlock(p) || ts.isSourceFile(p)) return null
  }
  return null
}

/**
 * 檔內所有註解的 [起, 迄) 位置(TypeScript 的註解範圍;JSX 的 {/* … *\/} 也算)。
 * 標記只認寫在註解裡的:字串屬性 title="@story-counter-example: …" 不算(2026-10-01 審查)。
 * JSX 文字裡的 // 不是註解,與 JsxText 重疊的範圍丟掉。
 */
function commentIndex(sf, text) {
  const seen = new Map()
  const jsxText = []
  const add = (ranges) => { for (const r of ranges ?? []) if (!seen.has(r.pos)) seen.set(r.pos, [r.pos, r.end]) }
  const visit = (n) => {
    if (ts.isJsxText(n)) { if (n.getText(sf).trim()) jsxText.push([n.getStart(sf), n.getEnd()]); return }
    add(ts.getLeadingCommentRanges(text, n.pos))
    add(ts.getTrailingCommentRanges(text, n.end))
    // {/* … *\/}:大括號後同一行的註解是「尾隨」註解(TypeScript 的 leading 只收換行之後的),兩種都收
    if (ts.isJsxExpression(n) && !n.expression) { add(ts.getTrailingCommentRanges(text, n.getStart(sf) + 1)); add(ts.getLeadingCommentRanges(text, n.getStart(sf) + 1)) }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  const ranges = [...seen.values()].filter(([a, b]) => !jsxText.some(([x, y]) => a < y && b > x)).sort((a, b) => a[0] - b[0])
  const lineStarts = sf.getLineStarts()
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1
  /** 第 n 行(1-based)上,落在註解裡的標記文字(含標記本身之後到註解結尾的內容) */
  const markersOn = (n, marker) => {
    const out = []
    for (const [a, b] of ranges) {
      if (lineOf(b - 1) < n || lineOf(a) > n) continue
      const body = text.slice(a, b)
      const at = body.indexOf(marker)
      if (at >= 0) out.push(body.slice(at))
    }
    return out
  }
  /** 第 n 行除了註解(與 JSX 註解的大括號)之外什麼都沒有 */
  const commentOnly = (n) => {
    const start = lineStarts[n - 1]
    const end = n < lineStarts.length ? lineStarts[n] : text.length
    const original = text.slice(start, end)
    if (original.trim() === '') return false
    let rest = original
    for (const [a, b] of ranges) {
      const x = Math.max(a, start)
      const y = Math.min(b, end)
      if (x < y) rest = rest.slice(0, x - start) + ' '.repeat(y - x) + rest.slice(y - start)
    }
    return rest.replace(/[{}\s]/g, '') === ''
  }
  /**
   * 標記對第 n 行有效:寫在第 n 行的註解裡(只管這一行),或第 n-1 行「只有註解」且那一行的註解帶標記(管下一行)。
   * 「{/* 標記 *\/}<div …>」那一行不是只有註解 —— 它只放行自己,不再連帶放行下一行(2026-10-01 審查)。
   */
  const markersFor = (n, marker) => [...markersOn(n, marker), ...(n > 1 && commentOnly(n - 1) ? markersOn(n - 1, marker) : [])]
  return { ranges, markersFor }
}
function lineStartingAt(sf, pos) { return sf.getLineAndCharacterOfPosition(pos).line + 1 }

/** class 字串裡的每個字(含所在行號、是否屬於分隔線元件自己的 class);落在 test-only 範圍裡的不收。 */
function classWords(sf, text, excluded = () => false) {
  const words = []
  let strings = 0
  const classIds = classIdentifiers(sf)
  const visit = (n) => {
    const isStr = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)
    const kind = isStr ? classContextOf(n, classIds) : null
    if (kind && (kind === 'direct' || looksLikeClassList(n.text)) && !excluded(n.getStart(sf))) {
      strings++
      const start = n.getStart(sf)
      const raw = text.slice(start, n.getEnd())
      const owner = ownerOf(n)
      const divider = DIVIDER_TAG.test(owner?.tagName.getText() ?? '')
      for (const m of raw.matchAll(/[^\s'"`{}$]+/g)) words.push({ word: m[0], base: utilityBase(m[0]), line: lineStartingAt(sf, start + m.index), divider, owner: owner ?? n })
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return { words, strings }
}

/** 某行(1-based)的註解是否帶某標記:同一行,或正上方連續的「只有註解」的行。 */
function markerNear(lines, lineNo, pattern, { contiguousAbove = true } = {}) {
  const found = []
  if (pattern.test(lines[lineNo - 1] ?? '')) found.push(lines[lineNo - 1])
  for (let i = lineNo - 2; i >= 0 && COMMENT_ONLY.test(lines[i]); i--) {
    if (pattern.test(lines[i])) found.push(lines[i])
    if (!contiguousAbove) break
  }
  return found
}
/** 檔頭(第一個非註解、非空白行之前)的註解行。 */
function headerLines(lines) {
  const out = []
  for (const l of lines) { if (l.trim() === '') continue; if (!COMMENT_ONLY.test(l)) break; out.push(l) }
  return out
}

/**
 * 運算式裡每條「識別字起頭的屬性存取路徑」:`!draft.title.trim()` → ['draft.title.trim'];`rating === 0` → ['rating']。
 * (a) 用它判斷「停用條件讀的是不是某個控件 value= 綁的值」。
 */
export function accessPaths(root) {
  const out = []
  const visit = (n) => {
    if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
      let path = n.text
      let cur = n
      while (cur.parent && ts.isPropertyAccessExpression(cur.parent) && cur.parent.expression === cur) { cur = cur.parent; path += `.${cur.name.text}` }
      out.push(path)
    }
    ts.forEachChild(n, visit)
  }
  if (root) visit(root)
  return out
}
const readsPath = (path, bound) => path === bound || path.startsWith(`${bound}.`)
function hasAncestorTag(node, tag) {
  for (let p = node.parent; p; p = p.parent) if (ts.isJsxElement(p) && p.openingElement.tagName.getText() === tag) return true
  return false
}

/**
 * (c):`{children}` / `{props.children}` 渲染的是一整塊(helper 的內容區),不是文字 —— 2026-10-01 審查的盲點:
 * Rule helper 的 `<div className="text-body font-medium">{title}</div>{children}` 原本因為後面「只接 {運算式}」被當成名稱 + 說明。
 */
const rendersChildren = (expr) => Boolean(expr) && ((ts.isIdentifier(expr) && expr.text === 'children') || (ts.isPropertyAccessExpression(expr) && expr.name.text === 'children'))
/** (c):某個 JSX 子節點是不是「純文字」(文字、不含 JSX 的 {運算式}、只含純文字的小寫原生元素、<br/>)。`{children}` 不是。 */
function isPlainText(child) {
  if (ts.isJsxText(child)) return true
  if (ts.isJsxExpression(child)) return !child.expression || (!containsJsx(child.expression) && !rendersChildren(child.expression))
  if (ts.isJsxSelfClosingElement(child)) return child.tagName.getText() === 'br'
  if (ts.isJsxElement(child)) return /^[a-z]/.test(tagOf(child)) && child.children.every(isPlainText)
  return false
}
const meaningfulChildren = (children) => children.filter((c) => !(ts.isJsxText(c) && c.getText().trim() === '') && !(ts.isJsxExpression(c) && !c.expression))
/**
 * (c):它是不是在替後面那一塊命名 —— 同一層後面有「不是純文字」的兄弟;或它是 <section> 的第一個子節點(區段的標題,
 * 後面只接說明段落也算)。只接說明文字、又不是區段開頭的,是「名稱 + 說明」。
 */
function titlesFollowingBlock(node) {
  const parent = node.parent
  if (!parent || !(ts.isJsxElement(parent) || ts.isJsxFragment(parent))) return false
  const siblings = meaningfulChildren([...parent.children])
  const at = siblings.indexOf(node)
  if (at === 0 && ts.isJsxElement(parent) && tagOf(parent) === 'section' && siblings.length > 1) return true
  return siblings.slice(at + 1).some((c) => !isPlainText(c))
}

/**
 * test-only 範圍(story-rules.md「Technical probe visibility」):標 tags:['test-only'] 的 story 物件,
 * 加上「只被 test-only 範圍用到」的模組層宣告(不動點迭代;export 出去的東西只看它自己有沒有標,不會被牽連)。回傳 [start, end) 區段。
 */
export function testOnlyRanges(sf) {
  const stmts = [...sf.statements]
  const unwrap = (e) => { let x = e; while (x && (ts.isAsExpression(x) || ts.isSatisfiesExpression(x) || ts.isParenthesizedExpression(x))) x = x.expression; return x }
  const isExported = (st) => Boolean(st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
  const isTestOnlyStory = (st) => ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => {
    const init = unwrap(d.initializer)
    return init && ts.isObjectLiteralExpression(init) && init.properties.some((prop) => ts.isPropertyAssignment(prop)
      && prop.name.getText(sf) === 'tags' && ts.isArrayLiteralExpression(prop.initializer)
      && prop.initializer.elements.some((e) => ts.isStringLiteralLike(e) && e.text === 'test-only'))
  })
  const names = (st) => {
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) return [st.name.text]
    if (ts.isVariableStatement(st)) return st.declarationList.declarations.filter((d) => ts.isIdentifier(d.name)).map((d) => d.name.text)
    return []
  }
  const owner = new Map()
  stmts.forEach((st, i) => { for (const n of names(st)) owner.set(n, i) })
  const usedBy = new Map(stmts.map((_, i) => [i, new Set()]))
  stmts.forEach((st, i) => {
    const visit = (n) => {
      if (ts.isIdentifier(n) && owner.has(n.text) && owner.get(n.text) !== i) usedBy.get(owner.get(n.text)).add(i)
      ts.forEachChild(n, visit)
    }
    visit(st)
  })
  const testOnly = new Set(stmts.flatMap((st, i) => (isTestOnlyStory(st) ? [i] : [])))
  for (let changed = true; changed;) {
    changed = false
    stmts.forEach((st, i) => {
      if (testOnly.has(i) || isExported(st) || names(st).length === 0) return
      const users = usedBy.get(i)
      if (users.size > 0 && [...users].every((u) => testOnly.has(u))) { testOnly.add(i); changed = true }
    })
  }
  return [...testOnly].sort((a, b) => a - b).map((i) => [stmts[i].getStart(sf), stmts[i].getEnd()])
}

const unwrapExpression = (e) => {
  let x = e
  while (x && (ts.isAsExpression(x) || ts.isSatisfiesExpression(x) || ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isTypeAssertionExpression(x))) x = x.expression
  return x
}
/**
 * inline style 間距屬性的值裡寫死的長度(回傳原文,沒有就回 null):非 0 的數字;字串 / 樣板字串拿掉 var(…) 之後還剩非 0 的長度字面值
 * (樣板字串裡的 ${數字} 代回成數字,其他運算式當未知)。calc() 照舊不收(檔頭「刻意不收」),'0 auto' 這種只有 0 的不收。
 */
export function styleLengthLiteral(value) {
  const v = unwrapExpression(value)
  if (!v) return null
  if (ts.isNumericLiteral(v)) return Number(v.text) !== 0 ? v.text : null
  if (ts.isPrefixUnaryExpression(v) && ts.isNumericLiteral(v.operand)) return Number(v.operand.text) !== 0 ? `-${v.operand.text}` : null
  let text = null
  if (ts.isStringLiteralLike(v)) text = v.text
  else if (ts.isTemplateExpression(v)) {
    text = v.head.text + v.templateSpans.map((sp) => {
      const inner = unwrapExpression(sp.expression)
      return (inner && ts.isNumericLiteral(inner) ? inner.text : ' ? ') + sp.literal.text
    }).join('')
  }
  if (text === null || text.includes('calc(')) return null
  const rest = text.replace(/var\((?:[^()]|\([^()]*\))*\)/g, ' ')
  const lengths = [...rest.matchAll(/(?:^|[\s,])(-?(?:[0-9]*\.)?[0-9]+)(?:px|rem|em)?(?=[\s,]|$)/g)]
  return lengths.some((m) => Number(m[1]) !== 0) ? text : null
}

export function parseSubmitIntent(commentLine) {
  const m = commentLine.match(SUBMIT_MARKER)
  if (!m) return null
  const intent = m[1]
  const reason = m[2].replace(/\*\/\s*\}?\s*$/, '').trim()
  if (!Object.hasOwn(SUBMIT_INTENTS, intent)) return { ok: false, why: `@submit-intent 的「${intent || '(空白)'}」不是 spec 明文的例外(只收 ${Object.keys(SUBMIT_INTENTS).join(' / ')})` }
  if (reason.length < 6) return { ok: false, why: '@submit-intent 沒寫理由(至少一句話說明為什麼這顆鈕是這種例外)' }
  return { ok: true, intent, reason }
}

export function parseLayoutEscape(markerText) {
  const reason = markerText.slice(LAYOUT_ESCAPE.length).replace(/\*\/\s*\}?\s*$/, '').trim()
  // 數的是字(code point),不是 UTF-16 單位:3 個 emoji 不是 6 個字(2026-10-06 審查)
  if ([...reason].length < 6) return { ok: false, why: '@layout-space-magic-ok 沒寫理由(至少一句話說明為什麼這個值刻意固定,引 layoutSpace.spec.md 對應的那一列)' }
  return { ok: true, reason }
}

/** 「這行字是範例畫面自己的內容,不是說明」:只放行 (f),每一層都能用,理由寫它是哪個畫面的什麼字 */
export function parseProductText(markerText) {
  const reason = markerText.slice(PRODUCT_TEXT_MARKER.length).replace(/\*\/\s*\}?\s*$/, '').trim()
  if ([...reason].length < 6) return { ok: false, why: `${PRODUCT_TEXT_MARKER} 沒寫理由(至少一句話說明它是範例裡哪個產品畫面的字)` }
  return { ok: true, reason }
}

export function parseCounterExample(commentLine) {
  const m = commentLine.match(COUNTER_MARKER)
  if (!m) return null
  const reason = m[1].replace(/\*\/\s*\}?\s*$/, '').trim()
  if ([...reason].length < 6) return { ok: false, why: '@story-counter-example 沒寫理由(至少一句話說明這一行為什麼正是本則要示範的 ❌ 寫法)' }
  return { ok: true, reason }
}

/**
 * 反例標記的定案(四條規則共用):該行,或正上方只有註解的一行(與 @layout-space-magic-ok 同一種位置語意)。
 * 設計原則層 + 理由合法 → 拿掉該命中;其他層 / 理由太短 → 照算,並在 note 說明標記為什麼不算數。
 */
function applyCounterExamples(hits, comments, layer, stats) {
  const kept = []
  for (let h of hits) {
    const product = h.rule === 'document-text' ? comments.markersFor(h.line, PRODUCT_TEXT_MARKER).map(parseProductText) : []
    if (product.some((v) => v.ok)) { stats.productTextHits.push(h); continue }
    if (product.length) h = { ...h, note: product[0].why }
    const near = comments.markersFor(h.line, '@story-counter-example:')
    if (near.length === 0) { kept.push(h); continue }
    if (!LAYERS[layer].counterExample) {
      kept.push({ ...h, note: `@story-counter-example 只在設計原則層(*.principles.stories.tsx)有效 —— ${LAYERS[layer].label}的範例會被照抄,不能標成反例` })
      continue
    }
    const verdicts = near.map(parseCounterExample)
    if (verdicts.some((v) => v.ok)) { stats.counterExamples++; stats.counterExampleHits.push(h); continue }
    kept.push({ ...h, note: verdicts[0].why })
  }
  return kept
}

function isHookSubmitState(expr, callsHook) {
  if (!callsHook) return false
  const terms = expr.getText().replace(/[()\s]/g, '').split('||')
  return terms.length > 0 && terms.every((t) => HOOK_STATE_TERM.test(t))
}

/**
 * 單檔分析 = 收集 + 分類器 + 定案。全樹掃描走 scanTree(同一套 collect / finalize,分類器一次叫完)。
 * @param {string} rel  repo 相對路徑
 * @param {string} text 原文
 * @param {{ typography: ReturnType<typeof loadTypography>, micro: ReturnType<typeof loadMicroPolicy>, classify: (text: string, lines: number[]) => Set<number>, looseMdPx: number }} instruments
 */
export function analyzeSource(rel, text, instruments) {
  const collected = collect(rel, text, instruments)
  return finalize(collected, instruments.classify(text, collected.microCandidates))
}

/** style={…} 指到的物件(常數、展開、三元、括號 / as 都追;(b) 的間距與 (d) 的字級共用這一支) */
function styleResolver(sf) {
  const declarations = new Map()
  const collectDecls = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && !declarations.has(n.name.text)) declarations.set(n.name.text, n.initializer)
    ts.forEachChild(n, collectDecls)
  }
  collectDecls(sf)
  const styleObjects = (expr, seen = new Set()) => {
    const e = unwrapExpression(expr)
    if (!e) return []
    if (ts.isObjectLiteralExpression(e)) return [e, ...e.properties.filter(ts.isSpreadAssignment).flatMap((sp) => styleObjects(sp.expression, seen))]
    if (ts.isIdentifier(e) && declarations.has(e.text) && !seen.has(e.text)) { seen.add(e.text); return styleObjects(declarations.get(e.text), seen) }
    if (ts.isConditionalExpression(e)) return [...styleObjects(e.whenTrue, seen), ...styleObjects(e.whenFalse, seen)]
    if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || e.operatorToken.kind === ts.SyntaxKind.BarBarToken || e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) return [...styleObjects(e.left, seen), ...styleObjects(e.right, seen)]
    return []
  }
  return styleObjects
}

/** (d) 的 inline style 那一半:字級 / 行高 / 字距寫成字面值(story 與共用小工具同一份判斷) */
function styleTextLiterals(sf, excluded = () => false) {
  const styleObjects = styleResolver(sf)
  const seen = new Set()
  const out = []
  const visit = (n) => {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'style' && n.initializer && ts.isJsxExpression(n.initializer) && n.initializer.expression && !excluded(n.getStart(sf))) {
      for (const prop of styleObjects(n.initializer.expression).flatMap((o) => [...o.properties])) {
        if (!ts.isPropertyAssignment(prop) || !STYLE_TEXT_PROP.test(prop.name.getText(sf)) || seen.has(prop) || excluded(prop.getStart(sf))) continue
        seen.add(prop)
        const literal = styleLengthLiteral(prop.initializer)
        if (literal !== null) out.push({ line: lineStartingAt(sf, prop.getStart(sf)), token: `style.${prop.name.getText(sf)}:${literal}` })
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return out
}

/**
 * (g) 給讀者看的範例要是真實情境(2026-12-23,BL-891;story-rules.md「範例最高準則」)。三種讀得出來的形狀:
 *   · extreme:story 的名字就在說極端狀況(字太長、塞滿、極限)—— 那是量測樣本,標 test-only;
 *   · badge-mix:同一則 story 用到的零件裡,SidebarMenuBadge 寫了兩種以上的 variant;
 *   · lone-plus:OverflowIndicator 前面沒有頭像 / 標籤(往外找到第一個前面有東西的那一層,那些東西裡沒有頭像、標籤或名單)。
 * 其餘「不真實」機器讀不出來,寫範例與規格核對時照 story-writing 的「範例取捨」判。test-only 的不看。
 */
const EXTREME_STORY_NAME = /過長|太長|超長|極長|極端|極限|塞滿|爆量|壓力測試/
const PLUS_COMPANION = /Avatar|<Tag\b|Person|\.map\(/
export function exampleRealityIssues(sf, ranges) {
  const issues = []
  const excluded = (pos) => ranges.some(([a, b]) => pos >= a && pos < b)
  const stmts = sf.statements.filter((st) => !excluded(st.getStart(sf)))
  const declared = new Map()
  for (const st of stmts) {
    if (ts.isFunctionDeclaration(st) && st.name) declared.set(st.name.text, st)
    else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) declared.set(d.name.text, st)
  }
  const reach = (st, seen = new Set()) => {
    if (seen.has(st)) return seen
    seen.add(st)
    const walk = (n) => { if (ts.isIdentifier(n) && declared.has(n.text)) reach(declared.get(n.text), seen); ts.forEachChild(n, walk) }
    walk(st)
    return seen
  }
  const badgeVariants = (st) => {
    const found = []
    const walk = (n) => {
      if (isElement(n) && tagOf(n) === 'SidebarMenuBadge') found.push({ at: n, variant: attribute(n, 'variant')?.initializer?.getText(sf) ?? '(預設)' })
      ts.forEachChild(n, walk)
    }
    walk(st)
    return found
  }
  for (const st of stmts) {
    if (!ts.isVariableStatement(st) || !st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    for (const d of st.declarationList.declarations) {
      const init = unwrapExpression(d.initializer)
      if (!init || !ts.isObjectLiteralExpression(init)) continue
      const name = init.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === 'name' && ts.isStringLiteralLike(p.initializer))
      if (name && EXTREME_STORY_NAME.test(name.initializer.text)) issues.push({ at: name, kind: 'extreme', token: name.initializer.text })
      const badges = [...reach(st)].flatMap(badgeVariants)
      const kinds = [...new Set(badges.map((b) => b.variant))]
      if (kinds.length > 1) issues.push({ at: badges.find((b) => b.variant !== badges[0].variant).at, kind: 'badge-mix', token: kinds.join(' / ') })
    }
  }
  const lonePlus = (node) => {
    let cur = node
    for (let up = node.parent; up; cur = up, up = up.parent) {
      if (ts.isJsxElement(up) || ts.isJsxFragment(up)) {
        const kids = meaningfulChildren(up.children)
        const before = kids.slice(0, kids.indexOf(cur))
        if (before.length) return !before.some((k) => PLUS_COMPANION.test(k.getText(sf)))
        if (ts.isJsxElement(up) && !['div', 'span', 'li'].includes(tagOf(up))) return true
      } else if (ts.isVariableDeclaration(up)) return false // 先存成變數再放進版面:放在哪裡從這裡讀不出來
      else if (ts.isPropertyAssignment(up)) return up.name.getText(sf) === 'render'
      else if (ts.isFunctionDeclaration(up) || ts.isSourceFile(up)) return ts.isFunctionDeclaration(up)
    }
    return false
  }
  const visit = (n) => {
    if (excluded(n.getStart(sf))) return
    if (isElement(n) && tagOf(n) === 'OverflowIndicator' && lonePlus(n)) issues.push({ at: n, kind: 'lone-plus', token: 'OverflowIndicator' })
    ts.forEachChild(n, visit)
  }
  for (const st of stmts) visit(st)
  return issues
}
/**
 * (h) 框住示範的外框寫死內距(判法見檔頭)。同一個 className 的字要合起來看:外框與內距常分兩段寫
 * (`border rounded-md ${frameInset}`),所以同檔常數也追進去;回傳每一個寫死的內距字與它所在的位置。
 */
const FRAME_PADDING = /^p[xytblrse]?-(?:([0-9.]+)|\[([0-9.]+)(px|rem|em)\])$/
// 一般密度的 tight 起算才當外框的內距:再小的是標籤、徽章自己的內距
// @value-source: packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md:12 「| `--layout-space-tight` | 12px | 16px |」
const FRAME_MIN_PX = 12
export function demoFramePaddings(sf, excluded = () => false) {
  const constants = new Map()
  const collectDecls = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) constants.set(n.name.text, n.initializer)
    ts.forEachChild(n, collectDecls)
  }
  collectDecls(sf)
  const wordsOf = (root) => {
    const out = []
    const seen = new Set()
    const walk = (n) => {
      if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
        for (const m of n.getText(sf).matchAll(/[^\s'"`{}$]+/g)) out.push({ base: utilityBase(m[0]), pos: n.getStart(sf) + m.index })
      } else if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression)) {
        // FRAME.box 只取那一格,不把整個物件併進來
        const holder = unwrapExpression(constants.get(n.expression.text))
        const cell = holder && ts.isObjectLiteralExpression(holder) ? holder.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === n.name.text) : null
        if (cell) walk(cell.initializer)
        return
      } else if (ts.isIdentifier(n) && constants.has(n.text) && !seen.has(n.text)) {
        seen.add(n.text)
        const value = unwrapExpression(constants.get(n.text))
        if (ts.isStringLiteralLike(value) || ts.isTemplateExpression(value) || ts.isConditionalExpression(value) || (ts.isCallExpression(value) && isClassCall(value))) walk(value)
        return
      }
      ts.forEachChild(n, walk)
    }
    walk(root)
    return out
  }
  const found = []
  const visit = (n) => {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'className' && n.initializer && !excluded(n.getStart(sf))) {
      const words = wordsOf(n.initializer)
      const has = (test) => words.some((w) => test(w.base))
      if (has((w) => w === 'border') && has((w) => /^rounded(?:-(?!none$)|$)/.test(w))) {
        for (const w of words) {
          const m = FRAME_PADDING.exec(w.base)
          if (m && (m[1] ? Number(m[1]) * 4 : inPx(m[2], m[3])) >= FRAME_MIN_PX) found.push({ pos: w.pos, at: n.getStart(sf), token: w.base })
        }
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return found
}

const REALITY_FIX = Object.freeze({
  extreme: '名字在說極端狀況 —— 這是量測樣本,標 tags: [\'test-only\'](story-rules.md「範例最高準則」);要給讀者看就換成真實會發生的內容',
  'badge-mix': '同一個側欄用了兩種徽章 —— 一個側欄只用一種(sidebar.spec.md「側欄的數量徽章」)',
  'lone-plus': '「+N」前面沒有頭像或標籤 —— 它只在這一排放不下時出現(overflow-indicator.spec.md「邊界案例」);已讀 / 未讀這類數量用 Badge',
})

function collect(rel, text, instruments) {
  const { typography, micro, looseMdPx } = instruments
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const lines = text.split('\n')
  const layer = layerOf(rel)
  const hits = []
  const stats = { buttons: 0, classStrings: 0, classWords: 0, headingCandidates: 0, testOnlyRanges: 0, counterExamples: 0, counterExampleHits: [], productTextHits: [], styleSpacing: 0, rowPadding: [], reality: [], demoFrames: [] }
  const comments = commentIndex(sf, text)
  const { stackSpacingOnly = false } = LAYERS[layer]
  const rowPaddingInScope = !stackSpacingOnly
  const hit = (rule, line, token, note) => {
    if (!LAYERS[layer].rules.includes(rule)) return
    hits.push({ rule, file: rel, line, token, text: (lines[line - 1] ?? '').trim(), ...(note ? { note } : {}) })
  }
  const callsHook = /\buseFormValidation\s*\(/.test(text)
  const fileIntents = headerLines(lines).filter((l) => SUBMIT_MARKER.test(l)).map(parseSubmitIntent)
  const ranges = testOnlyRanges(sf)
  stats.testOnlyRanges = ranges.length
  for (const issue of exampleRealityIssues(sf, ranges)) {
    const line = lineStartingAt(sf, issue.at.getStart(sf))
    stats.reality.push({ file: rel, line, token: issue.token, kind: issue.kind, text: (lines[line - 1] ?? '').trim() })
  }
  const excluded = (pos) => ranges.some(([a, b]) => pos >= a && pos < b)
  for (const f of demoFramePaddings(sf, excluded)) {
    const line = lineStartingAt(sf, f.pos)
    // 內距寫在常數裡時,標記寫在常數那一行或元素那一行都算
    const escapes = [...new Set([line, lineStartingAt(sf, f.at)])].flatMap((n) => comments.markersFor(n, LAYOUT_ESCAPE)).map(parseLayoutEscape)
    if (escapes.some((e) => e.ok)) continue
    stats.demoFrames.push({ file: rel, line, token: f.token, text: (lines[line - 1] ?? '').trim(), ...(escapes.length ? { note: escapes[0].why } : {}) })
  }
  // (a) 的第三種認法:控件 value= 綁的值(整檔收一次)
  const valuePaths = []
  const collectValues = (n) => {
    if (ts.isJsxAttribute(n) && n.name.getText() === 'value' && n.initializer && ts.isJsxExpression(n.initializer)) valuePaths.push(...accessPaths(n.initializer.expression))
    ts.forEachChild(n, collectValues)
  }
  collectValues(sf)

  // (b) 的 inline style 那一半:style={{ gap: 16, paddingBottom: '24px' }}(2026-10-01 審查:class 以外的寫死間距原本看不到)。
  // 2026-10-06 審查補洞:`{…} as React.CSSProperties` / satisfies / 括號、style 物件放在常數裡(style={cardStyle})、
  // 展開的常數(...base)、樣板字串(`${24}px`)、token 夾字面值('var(--x) 24px')。
  const styleSpacing = []
  const styleObjects = styleResolver(sf)
  const seenStyleProps = new Set()
  // (a) + (c):走 JSX
  const visit = (node) => {
    if (isElement(node) && excluded(node.getStart(sf))) return
    if (ts.isJsxAttribute(node) && node.name.getText(sf) === 'style' && node.initializer && ts.isJsxExpression(node.initializer)
      && node.initializer.expression && !excluded(node.getStart(sf))) {
      for (const obj of styleObjects(node.initializer.expression)) {
        for (const prop of obj.properties) {
          if (!ts.isPropertyAssignment(prop) || !STYLE_SPACING_PROP.test(prop.name.getText(sf)) || seenStyleProps.has(prop) || excluded(prop.getStart(sf))) continue
          seenStyleProps.add(prop)
          const literal = styleLengthLiteral(prop.initializer)
          if (literal !== null) styleSpacing.push({ line: lineStartingAt(sf, prop.getStart(sf)), token: `style.${prop.name.getText(sf)}:${literal}` })
        }
      }
    }
    if (rowPaddingInScope) {
      // (e) 列留白與頭像(2026-12-10 起;item-anatomy.spec.md「列的上下留白」)。不進棘輪,逃生口與反例標記都不放行。
      for (const issue of rowPartIssues(ts, node, (n) => tagOf(n))) {
        const line = lineStartingAt(sf, issue.at.getStart(sf))
        stats.rowPadding.push({ file: rel, line, token: issue.token, kind: issue.kind, text: (lines[line - 1] ?? '').trim() })
      }
    }
    if (isElement(node)) {
      const tag = tagOf(node)
      if (tag === 'Button') {
        stats.buttons++
        const variant = attribute(node, 'variant')
        const disabled = attribute(node, 'disabled')
        const primary = variant?.initializer && stringPieces(variant.initializer).includes('primary')
        const expr = disabled?.initializer && ts.isJsxExpression(disabled.initializer) ? disabled.initializer.expression : null
        const conditional = expr && expr.kind !== ts.SyntaxKind.TrueKeyword && expr.kind !== ts.SyntaxKind.FalseKeyword
        const submitType = stringPieces(attribute(node, 'type')?.initializer).includes('submit')
        const formSubmit = submitType || hasAncestorTag(node, 'form') || (expr && accessPaths(expr).some((p) => valuePaths.some((v) => readsPath(p, v))))
        if (primary && conditional && formSubmit && !isHookSubmitState(expr, callsHook)) {
          const line = lineStartingAt(sf, node.getStart(sf))
          const tagEnd = lineStartingAt(sf, openingOf(node).getEnd())
          const near = [...markerNear(lines, line, /@submit-intent:/), ...lines.slice(line, tagEnd).filter((l) => /@submit-intent:/.test(l))]
          const verdicts = [...near.map(parseSubmitIntent), ...fileIntents]
          if (!verdicts.some((v) => v?.ok)) {
            const bad = verdicts.find((v) => v && !v.ok)
            hit('primary-submit-disabled', line, `disabled={${expr.getText().replace(/\s+/g, ' ').slice(0, 60)}}`, bad?.why)
          }
        }
      }
      if (HEADING_SHAPED_TAGS.has(tag) && ts.isJsxElement(node)) {
        const cls = attribute(node, 'className')
        const tokens = stringPieces(cls?.initializer).flatMap((s) => s.split(/\s+/)).filter((w) => w && !w.includes(':'))
        const size = tokens.find((w) => typography.headingSizes.has(w))
        const weight = tokens.find((w) => TEXT_WEIGHTS.has(w))
        if (size && weight && !attribute(node, 'role') && !attribute(node, 'aria-level')) {
          stats.headingCandidates++
          const startLine = lineStartingAt(sf, node.getStart(sf))
          const kids = node.children.filter((c) => !(ts.isJsxText(c) && c.getText().trim() === ''))
          const plain = kids.length > 0 && kids.every((c) => ts.isJsxText(c) || (ts.isJsxExpression(c) && c.expression && !containsJsx(c.expression)))
          const clipped = tokens.some((w) => CLIPPED_TEXT.test(w))
          // 看的是元素的形狀(只有文字、沒截斷、後面接著它命名的區塊),不看它排成幾行:prettier 把文字放到自己那一行的
          // `<div className="text-h6 font-semibold">\n  本月營收\n</div>` 一樣是標題(2026-10-06 審查:原本只認同一行開頭結尾)
          if (plain && !clipped && titlesFollowingBlock(node)) hit('div-heading', startLine, `<${tag} ${size} ${weight}>`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  // (b) + (d):走 class 字串
  const { words, strings } = classWords(sf, text, excluded)
  stats.classStrings = strings
  stats.classWords = words.length
  const spacingByLine = new Map()
  // 同一個元素上沒有響應式前綴的字(lg:grid-cols-2 在窄畫面仍是上下疊)
  const siblings = new Map()
  if (stackSpacingOnly) for (const w of words) siblings.set(w.owner, (siblings.get(w.owner) ?? new Set()).add(w.word))
  for (const w of words) {
    // 分隔線元件自己的 class(<Separator className="my-2" /> 的 my-2)是分隔線的幾何,照 hook 放行;同一行別的元素的字照算
    if (!w.divider && (SPACING_WORD.test(w.base) || ARBITRARY_SPACING_PROPERTY.test(w.base)) && (!stackSpacingOnly || isStackDistance(w.base, looseMdPx, siblings.get(w.owner)))) {
      if (!spacingByLine.has(w.line)) spacingByLine.set(w.line, [])
      spacingByLine.get(w.line).push(w.base)
    }
    if (typography.isForeign(w.base)) hit('unknown-typography', w.line, w.base)
  }
  for (const st of styleTextLiterals(sf, excluded)) hit('unknown-typography', st.line, st.token)
  // (f) 頁面自己寫說明文字的樣式
  for (const d of documentTextHits(sf, { layer: LAYERS[layer].readsAs ?? layer, documentPage: isDocumentPage(rel), excluded })) hit('document-text', lineStartingAt(sf, d.pos), d.token, d.note ?? `改用 <${d.use}>`)
  for (const st of styleSpacing) {
    if (stackSpacingOnly && !isStackDistance(st.token, looseMdPx)) continue
    stats.styleSpacing++
    if (!spacingByLine.has(st.line)) spacingByLine.set(st.line, [])
    spacingByLine.get(st.line).push(st.token)
  }
  const microCandidates = []
  const survivors = []
  for (const [line, tokens] of spacingByLine) {
    // 逃生口只認寫在註解裡、而且有理由的(與 @story-counter-example 同一套位置語意;2026-10-01 審查:
    // 字串屬性裡的「@layout-space-magic-ok:」、空理由、「{/* 標記 *\/}<div>」連帶放行下一行,原本都算數)
    const escapes = comments.markersFor(line, LAYOUT_ESCAPE).map(parseLayoutEscape)
    // 2026-11-27(上游判定 H2 + H3 + H4):分類器另認「規格登記的寫法」(utility-registry canonical_micro_geometry
    // .spec_registered_patterns,例 頁面列表列 gap-3 + 左右 --layout-space-loose;上下 2026-12-10 起不寫死、不在登記裡),那些行的字不只 gap-1 / 2 —— 每一行都交給分類器判,
    // 分類器說不是 micro 的照舊算命中(以前只送「全是 gap-1 / 2」的行,其餘一律算,判法相同、只是多問一次)。
    microCandidates.push(line)
    survivors.push([line, tokens, escapes.some((e) => e.ok), escapes.find((e) => !e.ok)?.why])
  }
  return { rel, text, lines, layer, hits, stats, microCandidates, survivors, hit, comments }
}

/**
 * @param {Set<number>} notMicro 分類器判為「不是 canonical micro」的候選行
 * 逃生口放行的寫死間距(stats.escapeHits)也進棘輪:分類器本來就會放行的 micro 行不算(與 check_escape_marker_abuse.sh 的
 * countable_markers 同一個判法 —— 已被結構證明的 micro 不消耗額度),其餘每個被放行的字一筆。
 */
function finalize({ rel, lines, layer, hits, stats, microCandidates, survivors, hit, comments }, notMicro) {
  stats.escapeHits = []
  for (const [line, tokens, escaped, why] of survivors) {
    if (microCandidates.includes(line) && !notMicro.has(line)) continue
    if (escaped) {
      for (const t of tokens) stats.escapeHits.push({ rule: 'hardcoded-spacing', file: rel, line, token: t, text: (lines[line - 1] ?? '').trim() })
      continue
    }
    for (const t of tokens) hit('hardcoded-spacing', line, t, why)
  }
  const kept = applyCounterExamples(hits, comments, layer, stats)
  kept.sort((x, y) => x.line - y.line || RULE_IDS.indexOf(x.rule) - RULE_IDS.indexOf(y.rule) || x.token.localeCompare(y.token))
  return { hits: kept, stats }
}

/**
 * 全樹一次叫分類器,但每個檔各自建 JSX 樹(classify.files → _micro_geometry.sh filter-layout-candidates-files)。
 * 2026-12-01(BL-158)以前把各檔原文接成一份、檔與檔之間墊 nearby_line_limit + 1 行空白 —— 那時分類器只看「該行 + 往下 16 行」,
 * 空白隔得開;分類器改看 JSX 結構之後,上一個檔沒關上的元素(或 `a < b` 被當成的標籤)會把下一個檔的元素收成子元素,
 * 接檔就不再等於逐檔(meta-test 有一格合成兩個檔證明接起來會判錯、逐檔建樹不會)。逐檔叫 bash + python 要 45 次,所以仍一次叫。
 */
export function classifyBatch(collectedList, instruments) {
  const { classify } = instruments
  const jobs = collectedList.map((c) => ({ text: c.text, lines: c.microCandidates }))
  const flagged = typeof classify.files === 'function' ? classify.files(jobs) : jobs.map((job) => classify(job.text, job.lines))
  return new Map(collectedList.map((c, at) => [c, flagged[at]]))
}
function containsJsx(expr) {
  let found = false
  const visit = (n) => { if (found) return; if (isElement(n) || ts.isJsxFragment(n)) { found = true; return } ts.forEachChild(n, visit) }
  visit(expr)
  return found
}

// ── 全樹掃描 / 棘輪 ─────────────────────────────────────────────────────────────

/**
 * 例外標記綁的出處原文(純函式,read(rel) 回檔案原文或 null):@submit-intent 兩種 + @story-counter-example 一種。
 * 任一句不見了 = 儀器失效 —— 例外沒有出處就不再是例外。
 */
export function verifyMarkerSources(read) {
  for (const [intent, doc] of Object.entries(SUBMIT_INTENTS)) {
    const text = read(doc.spec)
    if (typeof text !== 'string' || !text.includes(doc.quote)) {
      throw new InstrumentError(`@submit-intent: ${intent} 綁的 spec 原文不見了(${doc.spec}「${doc.quote}」)—— 例外沒有出處就不再是例外`)
    }
  }
  for (const doc of COUNTER_EXAMPLE_SOURCES) {
    const text = read(doc.spec)
    if (typeof text !== 'string' || !text.includes(doc.quote)) {
      throw new InstrumentError(`@story-counter-example 綁的出處原文不見了(${doc.spec}「${doc.quote}」)—— 「只有設計原則層可以標反例」沒有出處,就不再是例外`)
    }
  }
}

/** 一般密度的 --layout-space-loose(px):layoutSpace.css 的 :root 那一格 */
function loadLooseMd(repo) {
  const css = 'packages/design-system/src/tokens/layoutSpace/layoutSpace.css'
  const text = existsSync(join(repo, css)) ? readFileSync(join(repo, css), 'utf8') : ''
  const px = Number(/:root\s*\{[^}]*--layout-space-loose:\s*([0-9]+)px/.exec(text)?.[1])
  if (!px) throw new InstrumentError(`${css} 讀不到一般密度的 --layout-space-loose`)
  return px
}

export function loadInstruments(repo = REPO) {
  verifyMarkerSources((rel) => { const at = join(repo, rel); return existsSync(at) ? readFileSync(at, 'utf8') : null })
  return { typography: loadTypography(repo), micro: loadMicroPolicy(repo), classify: microClassifier(repo), looseMdPx: loadLooseMd(repo) }
}

const PRIVATE_GLOB = 'packages/design-system/src/**/_*{,/**/*}.{ts,tsx}'
/** 範例用的私有檔(元件夾裡 `_` 開頭):給讀者看的範例用到的才收;只給 test-only 範例或元件自己用的列在 hidden。追不到檔 = 儀器失效 */
export function privateFilesOf(tree) {
  const found = storyPrivateFiles(tree, testOnlyRanges)
  if (found.unresolved.length) throw new InstrumentError(`範例匯入的私有檔解析不到:${found.unresolved.join('、')} —— 沒量到不是通過(M37)`)
  if (found.hidden.length && !found.visible.length) throw new InstrumentError(`${found.hidden.length} 個 \`_\` 開頭的檔沒有一個被範例用到 —— 追匯入的方法可能壞了(M37)`)
  return found
}
export function listPrivateFiles(repo = REPO) {
  const files = [...new Set([SCOPE_GLOB, HELPER_GLOB, PRIVATE_GLOB].flatMap((g) => globSync(g, { cwd: repo })))].map((f) => f.split('\\').join('/')).sort()
  return privateFilesOf({ files, has: (rel) => { const at = join(repo, rel); return existsSync(at) && statSync(at).isFile() }, read: (rel) => readFileSync(join(repo, rel), 'utf8') })
}
export function listScope(repo = REPO) {
  return [...globSync(SCOPE_GLOB, { cwd: repo }).map((f) => f.split('\\').join('/')), ...listPrivateFiles(repo).visible].sort()
}

export function listHelpers(repo = REPO) {
  return globSync(HELPER_GLOB, { cwd: repo }).map((f) => f.split('\\').join('/')).filter((f) => !/\.stories\.tsx$/.test(f)).sort()
}

/** 範例共用小工具的 (d):同一份判斷(typography.isForeign),不進基準。 */
export function helperTypography(rel, text, typography) {
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const lines = text.split('\n')
  return [...classWords(sf, text).words.filter((w) => typography.isForeign(w.base)).map((w) => ({ line: w.line, token: w.base })), ...styleTextLiterals(sf)]
    .map((w) => ({ rule: 'unknown-typography', file: rel, line: w.line, token: w.token, text: (lines[w.line - 1] ?? '').trim() }))
}

export function scanTree({ repo = REPO, instruments = loadInstruments(repo), files = listScope(repo), read = (rel) => readFileSync(join(repo, rel), 'utf8') } = {}) {
  const perFile = new Map()
  const counterPerFile = new Map()
  const escapePerFile = new Map()
  const layers = Object.fromEntries(Object.keys(LAYERS).map((l) => [l, 0]))
  for (const rel of files) layers[layerOf(rel)]++
  const stats = { files: files.length, layers, buttons: 0, classStrings: 0, classWords: 0, headingCandidates: 0, testOnlyRanges: 0, counterExamples: 0, styleSpacing: 0, escapes: 0, rowPadding: [], reality: [], demoFrames: [] }
  const collected = files.map((rel) => collect(rel, read(rel), instruments))
  const notMicro = classifyBatch(collected, instruments)
  for (const c of collected) {
    const r = finalize(c, notMicro.get(c))
    for (const k of Object.keys(stats)) if (typeof r.stats[k] === 'number' && k !== 'files') stats[k] += r.stats[k]
    if (r.hits.length) perFile.set(c.rel, r.hits)
    if (r.stats.counterExampleHits.length) counterPerFile.set(c.rel, r.stats.counterExampleHits)
    const escaped = [...r.stats.escapeHits, ...r.stats.productTextHits]
    if (escaped.length) escapePerFile.set(c.rel, escaped)
    stats.escapes += r.stats.escapeHits.length
    stats.rowPadding.push(...r.stats.rowPadding)
    stats.reality.push(...r.stats.reality)
    stats.demoFrames.push(...r.stats.demoFrames)
  }
  return { perFile, counterPerFile, escapePerFile, stats }
}

export const fingerprint = (h) => createHash('sha256').update(`${h.rule}\0${h.text.replace(/\s+/g, ' ')}\0${h.token}`).digest('hex').slice(0, 12)

/**
 * 基準裡的每一種計數:每一條規則 + 三種被標記放行的命中 —— 設計原則層的反例標記、@layout-space-magic-ok 逃生口、@story-product-text。
 * 三種放行都只准往下;多一筆 = 要隨基準檔一起送審(本機 --write-baseline,PR 裡看得到基準檔的 diff)。
 */
export const LEDGER_KEYS = Object.freeze([...RULE_IDS, COUNTER_KEY, ESCAPE_KEY, PRODUCT_TEXT_KEY])
/** 放行類的計數:比 base 多不算「基準放寬」(它本來就要隨基準檔送審),列進 review */
const RELEASE_KEYS = new Set([COUNTER_KEY, ESCAPE_KEY, PRODUCT_TEXT_KEY])
export { COUNTER_KEY, ESCAPE_KEY, PRODUCT_TEXT_KEY }
const keyApplies = (rel, key) => (key === COUNTER_KEY ? LAYERS[layerOf(rel)].counterExample : key === ESCAPE_KEY ? ruleApplies(rel, 'hardcoded-spacing') : key === PRODUCT_TEXT_KEY ? ruleApplies(rel, 'document-text') : ruleApplies(rel, key))
/** 某檔某格的命中清單;released = { counter: 反例標記放行的, escape: 逃生口與產品畫面標記放行的(看 hit.rule 分)}(各是 Map<file, hits[]>) */
const hitsFor = (perFile, released, rel, key) => (key === COUNTER_KEY ? released.counter?.get(rel) ?? []
  : key === ESCAPE_KEY || key === PRODUCT_TEXT_KEY ? (released.escape?.get(rel) ?? []).filter((h) => (h.rule === 'document-text') === (key === PRODUCT_TEXT_KEY))
    : (perFile.get(rel) ?? []).filter((h) => h.rule === key))
const releasedOf = (counterPerFile, escapePerFile) => ({ counter: counterPerFile ?? new Map(), escape: escapePerFile ?? new Map() })

export function buildBaseline(perFile, counterPerFile = new Map(), escapePerFile = new Map()) {
  const files = {}
  const totals = Object.fromEntries(LEDGER_KEYS.map((r) => [r, 0]))
  const released = releasedOf(counterPerFile, escapePerFile)
  for (const rel of [...new Set([...perFile.keys(), ...counterPerFile.keys(), ...escapePerFile.keys()])].sort()) {
    const entry = {}
    for (const key of LEDGER_KEYS) {
      const hs = hitsFor(perFile, released, rel, key)
      if (!hs.length) continue
      entry[key] = { count: hs.length, hits: hs.map(fingerprint).sort() }
      totals[key] += hs.length
    }
    files[rel] = entry
  }
  return {
    note: 'story 漂移棘輪(scripts/gates/static/story-layer-drift-invariant.mjs)的基準。每檔每條規則的 count 只准往下:高於這裡 = 新增漂移 → 紅;新檔 = 0。hits 是每筆命中的指紋,只用來指出「哪一行是新的」。數字變少後由人在本機跑 --write-baseline 收緊;CI 永遠不跑 --write-baseline。2026-09-30 首次建閘只收展示層;2026-10-01 全 DS 掃除後範圍擴到設計原則層(四條)與設計規格層((a)(c)(d)),同時收緊到掃除後的現況 —— 剩下的數字全在當時另有工作進行、留待下一輪的 Field / Rating / TreeView / Steps / AgentPanel / Dialog / Sheet / Toast / Button 九個資料夾,逐條清單用 --list 看,修法排在待辦總帳。',
    generatedBy: `node ${SELF} --write-baseline`,
    scope: `${SCOPE_GLOB}(展示層 / 設計原則層:每一條;設計規格層 *.anatomy.stories.tsx:(b) 只收上下疊的大距離;標 test-only 的 story 不收)+ 給讀者看的範例用到的私有檔(${PRIVATE_GLOB};跟展示層同一套)`,
    rules: RULE_IDS,
    counterExamples: `${COUNTER_KEY}:設計原則層放行的 ❌ 反例標記(只准往下;新增一個要隨基準檔一起送審)`,
    escapes: `${ESCAPE_KEY}:被 @layout-space-magic-ok 逃生口放行的寫死間距(每個字一筆;分類器本來就放行的 micro 不算;只准往下,新增要隨基準檔一起送審)`,
    productText: `${PRODUCT_TEXT_KEY}:標成「範例裡產品畫面自己的字」的那幾行(只准往下,新增要隨基準檔一起送審)`,
    totals,
    files,
  }
}

/**
 * 基準檔格式驗證:count 必須 = hits 數、每個指紋都是 12 碼十六進位、totals 必須 = 各檔加總;
 * 傳了 scope(目前的 story 清單)時,替不在清單裡的檔記數字也拒收(2026-10-01 審查:可以替還沒存在的檔預留額度)。
 * 數字彼此一致的手改(多記一筆 + totals 跟著加)格式驗不出來 —— 那一半由 auditBaselineAgainstBase 對 base 實測擋。
 */
export function validateBaseline(doc, { scope = null } = {}) {
  const problems = []
  if (!doc || typeof doc !== 'object' || !doc.files || typeof doc.files !== 'object') return ['基準檔缺 files']
  const inScope = scope ? new Set(scope) : null
  const sums = Object.fromEntries(LEDGER_KEYS.map((r) => [r, 0]))
  for (const [rel, entry] of Object.entries(doc.files)) {
    if (inScope && !inScope.has(rel)) problems.push(`${rel}:不在目前的 story 範圍(${SCOPE_GLOB})—— 基準不得替不存在的檔預留數字`)
    for (const [rule, v] of Object.entries(entry ?? {})) {
      if (!LEDGER_KEYS.includes(rule)) { problems.push(`${rel}:未知規則 ${rule}`); continue }
      if (!keyApplies(rel, rule)) problems.push(`${rel}:${LAYERS[layerOf(rel)].label}不收 ${rule}(基準不得替不在範圍的規則記數字)`)
      if (!Number.isInteger(v?.count) || v.count < 0 || !Array.isArray(v.hits) || v.hits.length !== v.count) problems.push(`${rel} ${rule}:count ${v?.count} 與 hits ${v?.hits?.length} 對不上`)
      else {
        const bad = v.hits.filter((fp) => typeof fp !== 'string' || !FINGERPRINT.test(fp))
        if (bad.length) problems.push(`${rel} ${rule}:指紋格式不對(要 12 碼十六進位):${bad.slice(0, 3).join(', ')}`)
        sums[rule] += v.count
      }
    }
  }
  for (const rule of LEDGER_KEYS) if ((doc.totals?.[rule] ?? (RELEASE_KEYS.has(rule) ? 0 : undefined)) !== sums[rule]) problems.push(`totals.${rule}=${doc.totals?.[rule]} ≠ 各檔加總 ${sums[rule]}`)
  return problems
}

/**
 * 基準不得比 base 寬(純函式):committed 是這次要提交的基準,baseMeasured 是**用同一支儀器**量 merge-base 那棵樹的結果。
 * 任一檔任一規則,基準記的數字 > base 實測 → 擋(手改加額度、替新檔預留、把別處的漂移搬進來都在這裡紅)。
 * 用實測而不是 base 的基準檔比:偵測規則變寬時兩邊一起變,不會把「儀器看得更清楚」誤當成新增(M37 同一支儀器)。
 * 反例標記比 base 多不擋,列進 review —— 它本來就要經人看過的基準更新(數字已由 compareWithBaseline 鎖住)。
 * baseRules = base 那份基準檔列的規則。base 還沒有的規則是這次變更引入的,沒有更早的數字可以守(跟整支閘第一次進來時一樣)→ 不擋,列進 introduced;
 * 合併之後 base 就有它,從那一刻起只准往下。不給 baseRules = 每一條都比。
 */
export function auditBaselineAgainstBase(committed, baseMeasured, baseRules = null) {
  const problems = []
  const review = []
  const introduced = new Map()
  const released = releasedOf(baseMeasured.counterPerFile, baseMeasured.escapePerFile)
  for (const [rel, entry] of Object.entries(committed?.files ?? {})) {
    for (const [key, v] of Object.entries(entry ?? {})) {
      const at = hitsFor(baseMeasured.perFile, released, rel, key).length
      if (baseRules && RULE_IDS.includes(key) && !baseRules.includes(key)) { introduced.set(key, (introduced.get(key) ?? 0) + (v?.count ?? 0)); continue }
      if (!(v?.count > at)) continue
      if (RELEASE_KEYS.has(key)) review.push({ file: rel, key, base: at, committed: v.count })
      else problems.push({ file: rel, key, base: at, committed: v.count })
    }
  }
  return { problems, review, introduced }
}

/**
 * 棘輪判定(純函式)。counterPerFile:設計原則層被反例標記放行的命中;escapePerFile:被 @layout-space-magic-ok / @story-product-text 放行的命中
 * (也只准往下)。
 */
export function compareWithBaseline(perFile, baseline, counterPerFile = new Map(), escapePerFile = new Map()) {
  const increases = []
  const decreases = []
  const baseFiles = baseline?.files ?? {}
  const released = releasedOf(counterPerFile, escapePerFile)
  for (const rel of new Set([...perFile.keys(), ...counterPerFile.keys(), ...escapePerFile.keys()])) {
    for (const rule of LEDGER_KEYS) {
      const hs = hitsFor(perFile, released, rel, rule)
      const base = baseFiles[rel]?.[rule]
      const before = base?.count ?? 0
      if (hs.length > before) {
        const pool = new Map()
        for (const fp of base?.hits ?? []) pool.set(fp, (pool.get(fp) ?? 0) + 1)
        const fresh = hs.filter((h) => { const fp = fingerprint(h); const n = pool.get(fp) ?? 0; if (n > 0) { pool.set(fp, n - 1); return false } return true })
        increases.push({ file: rel, rule, before, after: hs.length, newFile: !Object.hasOwn(baseFiles, rel), hits: fresh.length ? fresh : hs })
      } else if (hs.length < before) decreases.push({ file: rel, rule, before, after: hs.length })
    }
  }
  for (const [rel, entry] of Object.entries(baseFiles)) {
    if (perFile.has(rel) || counterPerFile.has(rel) || escapePerFile.has(rel)) continue
    for (const [rule, v] of Object.entries(entry)) decreases.push({ file: rel, rule, before: v.count, after: 0 })
  }
  return { increases, decreases }
}

export const totalsOf = (perFile) => {
  const t = Object.fromEntries(RULE_IDS.map((r) => [r, 0]))
  for (const hits of perFile.values()) for (const h of hits) t[h.rule]++
  return t
}

export function readBaseline(repo = REPO) {
  const p = join(repo, BASELINE_PATH)
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null
}

export function gitBlobId(buffer) {
  return createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buffer.length}\0`), buffer])).digest('hex')
}

function typographyFix(typography, token = '') {
  if (/^style\./.test(token)) return `${token} 是寫死的字級 / 行高 / 字距 —— 刪掉,改用 DS 字級 class:${[...typography.allowed].join(' / ')}(行高烤在字級裡)`
  if (typography.isRawTextSetting?.(token)) return `${token} 不是 DS 的行高 / 字距 —— 刪掉就好(行高烤在字級 token 裡;字距只有 tracking-shortcut 給快捷鍵用,typography.spec.md「line-height 覆蓋」「Letter-spacing」)`
  if (typography.isUnknownColor?.(token)) return `${token} 不是 DS 顏色(tokens 的 @theme 沒有 --color-${token.replace(/^[a-z]+-/, '').replace(/\/\d+$/, '')})—— 改用既有的顏色 token(color.spec.md「文字 / Icon 層級」等),或刪掉(繼承色)`
  return `改用 DS 字級:${[...typography.allowed].join(' / ')}(typography.css @utility)`
}
const describeHit = (h, typography) => {
  const fix = RULES[h.rule].fix ?? typographyFix(typography, h.token)
  const helper = h.file.startsWith('packages/design-system/src/stories-helpers/') && !/\.stories\.tsx$/.test(h.file)
  const layer = layerOf(h.file)
  const counter = !helper && LAYERS[layer].counterExample
    ? '\n      反例:這一行若正是本則要示範的 ❌ 寫法本身,在該行正上方寫 {/* @story-counter-example: 理由 */}(只在設計原則層有效)'
    : ''
  return `${h.file}:${h.line}  [${helper ? '範例共用小工具' : LAYERS[layer].label}] ${RULES[h.rule].label}  ${h.token}${h.note ? `  —— ${h.note}` : ''}\n      > ${h.text.slice(0, 140)}\n      規則:${RULES[h.rule].owner}\n      修法:${fix}${counter}`
}

// ── selftest ─────────────────────────────────────────────────────────────────

const SYNTHETIC_DRIFT = 'packages/design-system/src/components/SelftestDrift/selftest-drift.stories.tsx'
const SYNTHETIC_CLEAN = 'packages/design-system/src/components/SelftestClean/selftest-clean.stories.tsx'
/** 每條規則恰好一筆:(b)=6 (c)=7 (d)=8 (a)=10(送出鈕沒有 <form> / type,但停用條件讀的正是輸入框 value 綁的 email)。 */
export const SYNTHETIC_DRIFT_SOURCE = [
  "import { useState } from 'react'",
  "import { Button } from '@/design-system/components/Button/button'",
  "import { Input } from '@/design-system/components/Input/input'",
  'export const SignupCard = () => {',
  "  const [email, setEmail] = useState('')",
  '  return (<div className="flex flex-col gap-4">',
  '    <div className="text-body font-semibold">建立帳號</div>',
  '    <p className="text-body-sm text-fg-muted">完成後寄送確認信到你的信箱</p>',
  '    <Input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />',
  '    <Button variant="primary" disabled={!email}>建立帳號</Button>',
  '  </div>)',
  '}',
  '',
].join('\n')
export const SYNTHETIC_DRIFT_EXPECTED = [
  'hardcoded-spacing@6:gap-4',
  'div-heading@7:<div text-body font-semibold>',
  'unknown-typography@8:text-body-sm',
  'primary-submit-disabled@10:disabled={!email}',
]
/**
 * 同一段四條漂移,每條正上方都寫合法的 `@story-counter-example:`(設計原則層 ❌ 反例本身的寫法)。
 * 行號:(b)=8 (c)=10 (d)=12 (a)=15。
 */
export const SYNTHETIC_COUNTER_SOURCE = [
  "import { useState } from 'react'",
  "import { Button } from '@/design-system/components/Button/button'",
  "import { Input } from '@/design-system/components/Input/input'",
  'export const SignupCardWrong = () => {',
  "  const [email, setEmail] = useState('')",
  '  return (<>',
  '    {/* @story-counter-example: ❌ 反例:手刻卡片寫死 16px 間距,本則教的正是不要這樣排 */}',
  '    <div className="flex flex-col gap-4">',
  '      {/* @story-counter-example: ❌ 反例:用 div 當標題,本則教的正是要用 h1–h6 */}',
  '      <div className="text-body font-semibold">建立帳號</div>',
  '      {/* @story-counter-example: ❌ 反例:DS 沒有的字級 class,本則教的正是它不產生任何 CSS */}',
  '      <p className="text-body-sm text-fg-muted">完成後寄送確認信到你的信箱</p>',
  '      <Input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />',
  '      {/* @story-counter-example: ❌ 反例:新建表單在填完前停用送出鈕,本則教的正是不要這樣做 */}',
  '      <Button variant="primary" disabled={!email}>建立帳號</Button>',
  '    </div>',
  '  </>)',
  '}',
  '',
].join('\n')
export const SYNTHETIC_COUNTER_EXPECTED = [
  'hardcoded-spacing@8:gap-4',
  'div-heading@10:<div text-body font-semibold>',
  'unknown-typography@12:text-body-sm',
  'primary-submit-disabled@15:disabled={!email}',
]
/**
 * 乾淨的寫法:token 間距、h3 標題、hook 送出狀態、合法 @submit-intent、micro 行內群、逃生口、分隔線、靜態停用示範;
 * 另有 (c)(d) 的邊界反例:12px 標籤加粗(不是標題級字級)、有子元素(含跨行的)、顏色 / 對齊 / 帶 variant 前綴的 DS 字級;
 * 以及第一版誤擋的 DS 寫法:側欄 chrome 的 workspace brand(sidebar.stories.tsx WorkspaceBrand;sidebar.spec.md「Chrome 內的 text element」
 * 明文 chrome 文字用 `text-body-lg font-medium`)、列裡的「名稱 + 說明」、截斷的列標籤後接元件、批次操作鈕「沒選東西時停用」。
 */
export const SYNTHETIC_CLEAN_SOURCE = [
  "import { Button } from '@/design-system/components/Button/button'",
  "import { Separator } from '@/design-system/components/Separator/separator'",
  "import { useFormValidation } from '@/design-system/components/Field/field'",
  'export function WorkspaceForm({ dirty, selected }: { dirty: boolean; selected: string[] }) {',
  "  const form = useFormValidation({ initialValues: { name: '' }, intent: 'create', onSubmit: () => {} })",
  '  return (<>',
  '    <form onSubmit={form.handleSubmit} className="flex flex-col gap-[var(--layout-space-loose)]">',
  '      <h3 className="text-body font-semibold">建立工作區</h3>',
  '      <span className="inline-flex items-center gap-1">3 位成員</span>',
  '      {/* @layout-space-magic-ok: 夾具 —— 刻意固定的 8px 行內群 */}',
  '      <div className="flex gap-2">已選 2 項</div>',
  '      <Separator className="my-2" />',
  '      <p className="text-caption text-fg-muted text-left md:text-body-lg">名稱之後可以再改</p>',
  '      <div className="text-caption text-fg-secondary font-medium">欄位說明(12px 標籤,不是標題級字級)</div>',
  '      <span className="text-body font-medium"><Badge /> 有子元素的不是單純標題文字</span>',
  '      <div className="text-body font-semibold">',
  '        <Badge /> 跨行、而且有子元素(不是單純標題文字)',
  '      </div>',
  '      <Button type="submit" variant="primary" disabled={form.submitDisabled || form.isSubmitting}>建立工作區</Button>',
  '      {/* @submit-intent: update — 夾具:更新類表單沒改就不用存 */}',
  '      <Button variant="primary" disabled={!dirty}>儲存變更</Button>',
  '      <Button variant="primary" disabled>停用狀態示範</Button>',
  '      <Button variant="primary" disabled={true}>停用狀態示範(寫成字面值)</Button>',
  '      <Button variant="tertiary" disabled={!dirty}>還原</Button>',
  '    </form>',
  '    <div className="flex items-center gap-[var(--layout-space-tight)]">',
  '      <Avatar alt="Acme Inc" size="sm" />',
  '      <span className="text-body-lg font-medium truncate">Acme Inc</span>',
  '    </div>',
  '    <div className="flex flex-col">',
  '      <div className="text-body font-medium text-foreground">陳美惠</div>',
  '      <div className="text-caption text-fg-secondary">產品設計師 · Design Platform</div>',
  '    </div>',
  '    <div className="flex items-center">',
  '      <div className="text-body font-medium truncate">AirPods Pro(第二代)</div>',
  '      <Badge count={3} />',
  '    </div>',
  '    <div className="flex items-center gap-[var(--layout-space-tight)]">',
  '      <Button variant="primary" disabled={selected.length === 0}>封存選取的 {selected.length} 張工單</Button>',
  '    </div>',
  '  </>)',
  '}',
  '',
].join('\n')
/**
 * 註記不合法 / 名字對了但出處不對 → 必須仍紅(行號 4 / 6 / 7 / 9)。
 * 第 8 行是反面:逃生口寫在**同一行**照 hook 的語意放行;第 9 行的上一行(第 8 行)不是「只有註解的一行」,所以不放行。
 */
export const SYNTHETIC_BAD_ANNOTATIONS_SOURCE = [
  "import { Button } from '@/design-system/components/Button/button'",
  'export const Bad = ({ form, dirty, empty }: any) => (<form>',
  '  {/* @submit-intent: create — 夾具:新建不是 spec 明文的例外 */}',
  '  <Button variant="primary" disabled={!dirty}>建立</Button>',
  '  {/* @submit-intent: update — */}',
  '  <Button variant="primary" disabled={!dirty}>儲存</Button>',
  '  <Button variant="primary" disabled={form.submitDisabled}>送出(這檔沒有呼叫 hook)</Button>',
  '  <div className="p-4">{/* @layout-space-magic-ok: 不是只有註解的一行,不算數 */}</div>',
  '  <div className="gap-3">{empty}</div>',
  '</form>)',
  '',
].join('\n')

/**
 * @param {(line: string) => void} [log]
 * @param {string} [repo]
 * @param {object} [instruments] 只給 meta-test 換掉儀器用(證明 selftest 在儀器壞掉時自己會紅,不是恆綠)
 */
export function selftest(log = console.log, repo = REPO, instruments = loadInstruments(repo)) {
  const problems = []
  const expect = (cond, msg) => { if (!cond) problems.push(msg) }
  const { typography, classify } = instruments
  const keysOf = (hits) => hits.map((h) => `${h.rule}@${h.line}:${h.token}`)

  // 範例用的私有檔(2026-12-28):同一段漂移寫在 `_x-demo.tsx` 跟寫在展示層一樣紅;收不收看誰用它,不看檔名
  const demoDir = 'packages/design-system/src/components/SelftestPrivate/'
  const demoDrift = 'export const Part = () => <div className="flex items-center gap-[13px] p-[7px]"><b>a</b></div>\n'
  for (const at of [`${demoDir}_part-demo.tsx`, `${demoDir}part.stories.tsx`]) {
    const got = keysOf(analyzeSource(at, demoDrift, instruments).hits).join(' / ')
    expect(got === 'hardcoded-spacing@1:gap-[13px] / hardcoded-spacing@1:p-[7px]', `${at} 寫死的間距應剛好 2 筆,實得 ${got || '0 筆'}`)
  }
  const demoTree = {
    'a.stories.tsx': "import { Seen } from './_seen-demo'\nimport { Probe } from './_probe'\nimport type { T } from './_type-only'\nexport const A = { render: () => <Seen /> }\nexport const P = { tags: ['test-only'], render: () => <Probe /> }\n",
    '_seen-demo.tsx': "import { model } from './_model'\nexport const Seen = () => <i>{model}</i>\n",
    '_model.ts': "export { Deep as model } from '@/design-system/stories-helpers/selftest-bridge'\n",
    '../../stories-helpers/selftest-bridge.ts': "export * from './selftest-bridge-2'\n",
    '../../stories-helpers/selftest-bridge-2.ts': "export * from '@/design-system/components/SelftestPrivate/_deep-demo'\nexport const lazy = () => import(`../components/SelftestPrivate/_parts/lazy-demo`)\n",
    '_parts/lazy-demo.tsx': "export { Row as Lazy } from './row-demo'\n", '_parts/row-demo.tsx': 'export const Row = 1\n',
    '_deep-demo.tsx': 'export const Deep = 1\n', '_probe.tsx': 'export const Probe = () => null\n', '_type-only.tsx': 'export type T = 1\n',
    'a.tsx': "import { Own } from './_own-part'\nexport const Comp = Own\n", '_own-part.tsx': 'export const Own = 1\n',
  }
  const demoSplit = (tree) => {
    const texts = new Map(Object.entries(tree).map(([name, text]) => [name.startsWith('../../') ? `packages/design-system/src/${name.slice(6)}` : demoDir + name, text]))
    return storyPrivateFiles({ files: [...texts.keys()].filter((f) => f !== `${demoDir}a.tsx`), has: (f) => texts.has(f), read: (f) => texts.get(f) }, testOnlyRanges)
  }
  const namesIn = (list) => list.map((f) => f.slice(demoDir.length)).join(' ')
  const split = demoSplit(demoTree)
  expect(namesIn(split.visible) === '_deep-demo.tsx _parts/lazy-demo.tsx _parts/row-demo.tsx _seen-demo.tsx', `給讀者看的範例用到的(含隔著 .ts、共用小工具、動態載入與底線資料夾的)才收,實得 ${namesIn(split.visible)}`)
  expect(namesIn(split.hidden) === '_own-part.tsx _probe.tsx _type-only.tsx', `只給 test-only 範例、只匯入型別、只給元件自己用的不收,實得 ${namesIn(split.hidden)}`)
  const promoted = demoSplit({ ...demoTree, 'a.stories.tsx': demoTree['a.stories.tsx'].replace("tags: ['test-only'], ", '') })
  expect(namesIn(promoted.visible).includes('_probe.tsx'), '同一個夾具改給讀者看的範例用 → 應收進來')
  const gone = demoSplit({ 'a.stories.tsx': demoTree['a.stories.tsx'] })
  expect(gone.unresolved.length === 1, `範例匯入的私有檔不見 → 應列成解析不到,實得 ${gone.unresolved.length}`)

  // 0. 儀器本身兩面:字級集合讀得到且分得出標題級;分類器「放行 micro、留下 macro」兩面都看得到
  expect(typography.allowed.has('text-body') && typography.allowed.has('text-caption'), `字級集合應含 text-body / text-caption,實得 ${[...typography.allowed]}`)
  expect(typography.headingSizes.has('text-h1') && typography.headingSizes.has('text-body') && !typography.headingSizes.has('text-caption'), `標題級字級應含 h1 / body、不含 caption,實得 ${[...typography.headingSizes]}`)
  expect(typography.isTypographyShaped('text-body-sm') && typography.isTypographyShaped('text-xs') && !typography.isTypographyShaped('text-fg-muted') && !typography.isTypographyShaped('text-left'), '字級形狀判斷應抓 text-body-sm / text-xs、不抓顏色與對齊')
  const probe = ['<span className="inline-flex items-center gap-1">a</span>', '<div className="flex flex-col gap-2">', '<li className="x"/>'].join('\n')
  const notMicro = classify(probe, [1, 2])
  expect(!notMicro.has(1) && notMicro.has(2), `分類器應放行第 1 行(inline-flex micro)、留下第 2 行(flex-col macro),實得留下 ${[...notMicro]}`)

  // 1. 原版 Rating(82f24938):(a)(b)(c) 都在原本那幾行紅;以真實路徑對目前基準比,三條都是「新增」
  const fixture = readFileSync(join(repo, RATING_BEFORE_FIXTURE))
  expect(gitBlobId(fixture) === RATING_BEFORE_BLOB, `對照組 fixture 不是 82f24938 的原版(blob ${gitBlobId(fixture)} ≠ ${RATING_BEFORE_BLOB})`)
  const before = analyzeSource(RATING_STORY, fixture.toString('utf8'), instruments).hits
  const lineSet = (rule) => [...new Set(before.filter((h) => h.rule === rule).map((h) => h.line))].join(',')
  expect(lineSet('primary-submit-disabled') === '78', `原版 (a) 應只在 :78(disabled={rating === 0}),實得 ${lineSet('primary-submit-disabled')}`)
  // :37 的商品名(truncate、塞在卡片列裡)是列的標籤,不是標題 —— 那一段的病是手刻卡片(:28 / :35 的間距),由 (b) 抓
  expect(lineSet('div-heading') === '62', `原版 (c) 應只在 :62(「為這次服務評分」卡片標題),實得 ${lineSet('div-heading')}`)
  expect(lineSet('hardcoded-spacing') === '28,35,43,61,66,77', `原版 (b) 應在 :28 / :35 / :43 / :61 / :66 / :77,實得 ${lineSet('hardcoded-spacing')}`)
  expect(lineSet('unknown-typography') === '', `原版沒有不存在的字級 class,實得 ${lineSet('unknown-typography')}`)
  const baseline = readBaseline(repo)
  const revert = compareWithBaseline(new Map([[RATING_STORY, before]]), baseline)
  const revertRules = new Set(revert.increases.map((i) => i.rule))
  for (const rule of ['primary-submit-disabled', 'hardcoded-spacing', 'div-heading']) expect(revertRules.has(rule), `把 Rating 改回原版,棘輪應在 ${rule} 紅(對基準比)`)

  // 2. 合成新檔:四條規則各一筆,指到正確的 file:line
  const drift = analyzeSource(SYNTHETIC_DRIFT, SYNTHETIC_DRIFT_SOURCE, instruments).hits
  expect(JSON.stringify(keysOf(drift)) === JSON.stringify(SYNTHETIC_DRIFT_EXPECTED), `合成新檔應恰好 ${SYNTHETIC_DRIFT_EXPECTED.join(' / ')},實得 ${keysOf(drift).join(' / ')}`)
  const driftCmp = compareWithBaseline(new Map([[SYNTHETIC_DRIFT, drift]]), baseline)
  expect(driftCmp.increases.length === 4 && driftCmp.increases.every((i) => i.newFile && i.before === 0 && i.hits.length === 1 && i.hits[0].file === SYNTHETIC_DRIFT), `合成新檔對基準比應是 4 條新增、每條 1 筆,實得 ${JSON.stringify(driftCmp.increases.map((i) => [i.rule, i.before, i.after]))}`)

  // 3. 乾淨的合成檔 0 筆
  const clean = analyzeSource(SYNTHETIC_CLEAN, SYNTHETIC_CLEAN_SOURCE, instruments).hits
  expect(clean.length === 0, `乾淨合成檔應 0 筆,實得 ${keysOf(clean).join(' / ')}`)

  // 3b. (d) 2026-10-20 擴充:不存在的 DS 顏色(T14 text-fg-primary、border-border-muted)、任意字級 text-[Npx](T8);2026-12-22 加 DS 沒有的行高 / 字距,設計規格層與 stories-helpers 也收
  expect(typography.isUnknownColor('text-fg-primary') && typography.isUnknownColor('border-border-muted') && !typography.isUnknownColor('text-fg-muted') && !typography.isUnknownColor('bg-primary/10') && !typography.isUnknownColor('border-t') && !typography.isUnknownColor('text-left'), '顏色判斷應抓 text-fg-primary / border-border-muted、不抓 text-fg-muted / bg-primary/10 / border-t / text-left')
  const dExtSource = [
    'export const Demo = () => (<div>',
    '  <p className="text-caption text-fg-primary">說明</p>',
    '  <span className="text-[11px] font-mono text-fg-muted">移動紀錄</span>',
    '  <div className="border border-dashed border-border-muted" />',
    '  <span className="text-[var(--primary)] text-fg-muted bg-surface-raised border-divider">ok</span>',
    '  <span className="hover:text-primary-hover text-error-text bg-primary/10 ring-ring">ok</span>',
    '  <span className="text-caption font-mono leading-none">量測標註</span>',
    '  <span className="text-caption font-semibold uppercase tracking-wider">面板小標</span>',
    '  <span className="text-body leading-compact">ok</span><kbd className="text-caption tracking-shortcut">ok</kbd>',
    '  <TkVal token="text-[10px]" value="leading-none" />',
    '</div>)',
    '',
  ].join('\n')
  const dKeys = (rel) => keysOf(analyzeSource(rel, dExtSource, instruments).hits.filter((h) => h.rule === 'unknown-typography')).join(' / ')
  const principlesRel = 'packages/design-system/src/components/SelftestDrift/selftest-drift.principles.stories.tsx'
  const anatomyRel = 'packages/design-system/src/components/SelftestDrift/selftest-drift.anatomy.stories.tsx'
  const wantD = ['2:text-fg-primary', '3:text-[11px]', '4:border-border-muted', '7:leading-none', '8:tracking-wider'].map((k) => `unknown-typography@${k}`).join(' / ')
  // 展示層 2026-10-21(r1b TV-05)、設計規格層 2026-12-22 起收任意字級:三層同一段都要恰好這五筆;以資料寫的 text-[10px](token / value 屬性)不算
  for (const [name, rel] of [['設計原則層', principlesRel], ['展示層', SYNTHETIC_DRIFT], ['設計規格層', anatomyRel]]) expect(dKeys(rel) === wantD, `(d) 擴充:${name}應恰好 ${wantD},實得 ${dKeys(rel)}`)
  const helperKeys = keysOf(helperTypography('packages/design-system/src/stories-helpers/anatomy/selftest-utils.tsx', dExtSource, typography)).join(' / ')
  expect(helperKeys === wantD, `(d) 擴充:stories-helpers 應恰好 ${wantD},實得 ${helperKeys}`)
  const tabsBefore = readFileSync(join(repo, TABS_BEFORE_FIXTURE))
  expect(gitBlobId(tabsBefore) === TABS_BEFORE_BLOB, `對照組 fixture 不是 be2f1324 的 tabs.principles(blob ${gitBlobId(tabsBefore)} ≠ ${TABS_BEFORE_BLOB})`)
  const tabsHits = analyzeSource(TABS_STORY, tabsBefore.toString('utf8'), instruments).hits.filter((h) => h.token === 'text-fg-primary').map((h) => h.line).join(',')
  expect(tabsHits === '62,91,92,93', `be2f1324 tabs.principles 的 text-fg-primary 應在 :62 / :91 / :92 / :93 紅,實得 ${tabsHits}`)

  // 4. 註記 / 出處不合法 → 仍紅
  const bad = analyzeSource(SYNTHETIC_DRIFT, SYNTHETIC_BAD_ANNOTATIONS_SOURCE, instruments).hits
  const badKeys = bad.map((h) => `${h.rule}@${h.line}`)
  const wantBad = ['primary-submit-disabled@4', 'primary-submit-disabled@6', 'primary-submit-disabled@7', 'hardcoded-spacing@9']
  expect(JSON.stringify(badKeys) === JSON.stringify(wantBad), `不合法註記應全紅(${wantBad.join(' / ')}),實得 ${badKeys.join(' / ')}`)
  expect(bad.find((h) => h.line === 4)?.note?.includes('create') && bad.find((h) => h.line === 6)?.note?.includes('理由'), '未知 intent / 沒寫理由應各自說明原因')

  // 4b. 整檔註記:檔頭寫合法 intent → 整檔放行;檔頭寫不合法 intent → 仍紅;寫在檔中間(不是檔頭)→ 不算整檔
  const composerBody = "import { Button } from '@/design-system/components/Button/button'\nexport const Reply = ({ text, setText }: { text: string; setText: (v: string) => void }) => (<div>\n  <Textarea value={text} onChange={(e) => setText(e.target.value)} aria-label=\"回覆\" />\n  <Button variant=\"primary\" disabled={!text.trim()}>送出</Button>\n</div>)\n"
  const fileOk = analyzeSource(SYNTHETIC_DRIFT, `// @submit-intent: composer — 夾具:整檔都是對話輸入盒,空白時送出鈕不可按\n${composerBody}`, instruments).hits
  const fileBad = analyzeSource(SYNTHETIC_DRIFT, `// @submit-intent: chat — 夾具:不是 spec 明文的例外名稱\n${composerBody}`, instruments).hits
  const fileMid = analyzeSource(SYNTHETIC_DRIFT, `${composerBody}// @submit-intent: composer — 夾具:寫在檔尾不是檔頭\n`, instruments).hits
  expect(fileOk.length === 0, `檔頭合法的 @submit-intent 應整檔放行,實得 ${keysOf(fileOk).join(' / ')}`)
  expect(keysOf(fileBad).join() === 'primary-submit-disabled@5:disabled={!text.trim()}' && fileBad[0].note?.includes('chat'), `檔頭不合法的 intent 應仍紅並說明,實得 ${keysOf(fileBad).join(' / ')}`)
  expect(keysOf(fileMid).join() === 'primary-submit-disabled@4:disabled={!text.trim()}', `寫在檔尾的註記不算整檔,實得 ${keysOf(fileMid).join(' / ')}`)

  // 4c. (a) 兩面對照:同一顆「沒選東西時停用」的主鈕 —— 批次操作(不是表單送出)0 筆;
  //     加 type="submit" / 包進 <form> / 停用條件讀的 selected 是控件 value= 綁的值 → 各自 1 筆
  const bulk = (wrapOpen, wrapClose, extra, typeAttr) => [
    "import { Button } from '@/design-system/components/Button/button'",
    "export const Bulk = ({ selected, setSelected }: { selected: string[]; setSelected: (v: string[]) => void }) => (",
    `  ${wrapOpen}`,
    `    ${extra}`,
    `    <Button variant="primary"${typeAttr} disabled={selected.length === 0}>封存選取的 {selected.length} 張工單</Button>`,
    `  ${wrapClose}`,
    ')',
    '',
  ].join('\n')
  const aKeys = (src) => keysOf(analyzeSource(SYNTHETIC_DRIFT, src, instruments).hits.filter((h) => h.rule === 'primary-submit-disabled')).join()
  const hitAt5 = 'primary-submit-disabled@5:disabled={selected.length === 0}'
  expect(aKeys(bulk('<div>', '</div>', '{/* 批次操作列 */}', '')) === '', `批次操作鈕(不是表單送出)不該紅,實得 ${aKeys(bulk('<div>', '</div>', '{/* 批次操作列 */}', ''))}`)
  expect(aKeys(bulk('<div>', '</div>', '{/* 批次操作列 */}', ' type="submit"')) === hitAt5, '同一顆鈕加 type="submit" 應紅')
  expect(aKeys(bulk('<form>', '</form>', '{/* 表單 */}', '')) === hitAt5, '同一顆鈕包進 <form> 應紅')
  expect(aKeys(bulk('<div>', '</div>', '<CheckboxGroup value={selected} onValueChange={setSelected} options={[]} />', '')) === hitAt5, '停用條件讀的 selected 是控件 value 綁的值 → 應紅')

  // 4d. (c) 兩面對照:同一行加粗 body 字 —— 後面只接說明文字(名稱 + 說明)0 筆;後面接元件 / 是 <section> 開頭 → 1 筆;
  //     換成 span、加 truncate → 0 筆
  const nameRow = (tag, cls, follower, wrap = 'div') => [
    'export const Person = () => (',
    `  <${wrap} className="flex flex-col">`,
    `    <${tag} className="text-body font-medium${cls}">陳美惠</${tag}>`,
    `    ${follower}`,
    `  </${wrap}>`,
    ')',
    '',
  ].join('\n')
  const cKeys = (src) => analyzeSource(SYNTHETIC_DRIFT, src, instruments).hits.filter((h) => h.rule === 'div-heading').map((h) => `${h.rule}@${h.line}`).join()
  const caption = '<div className="text-caption text-fg-secondary">產品設計師 · Design Platform</div>'
  const component = '<DescriptionList items={[]} />'
  expect(cKeys(nameRow('div', '', caption)) === '', '名稱 + 說明(後面只接文字)不該算標題')
  expect(cKeys(nameRow('div', '', component)) === 'div-heading@3', '同一行後面接元件 → 應算標題')
  expect(cKeys(nameRow('div', '', caption, 'section')) === 'div-heading@3', '<section> 的第一個子節點 → 應算標題')
  expect(cKeys(nameRow('span', '', component)) === '', 'span(行內文字槽,chrome brand / 列標籤)不在範圍')
  expect(cKeys(nameRow('div', ' truncate', component)) === '', '截斷的列標籤不在範圍')

  // 4e. test-only 兩面對照:同一段四條漂移放在 test-only story(含只被它用到的模組層小元件)→ 0 筆;
  //     拿掉標記 → 4 筆;test-only 之外還有給人看的 story 也用到那個小元件 → 4 筆
  const probeStory = (tags, extraStory = '') => [
    "import type { StoryObj } from '@storybook/react-vite'",
    "import { useState } from 'react'",
    "import { Button } from '@/design-system/components/Button/button'",
    "import { Input } from '@/design-system/components/Input/input'",
    'function ProbeForm() {',
    "  const [email, setEmail] = useState('')",
    '  return (<div className="flex flex-col gap-4">',
    '    <div className="text-body font-semibold">建立帳號</div>',
    '    <p className="text-body-sm text-fg-muted">量測用夾具</p>',
    '    <Input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />',
    '    <Button variant="primary" disabled={!email}>建立帳號</Button>',
    '  </div>)',
    '}',
    `export const Probe: StoryObj = { name: '測試夾具', ${tags}render: () => <ProbeForm /> }`,
    extraStory,
    '',
  ].join('\n')
  const probeHits = (src) => analyzeSource(SYNTHETIC_DRIFT, src, instruments).hits.map((h) => `${h.rule}@${h.line}`).join()
  const probeAll = 'hardcoded-spacing@7,div-heading@8,unknown-typography@9,primary-submit-disabled@11'
  expect(probeHits(probeStory("tags: ['test-only'], ")) === '', `test-only story 與只被它用到的小元件應 0 筆,實得 ${probeHits(probeStory("tags: ['test-only'], "))}`)
  expect(probeHits(probeStory('')) === probeAll, `拿掉 test-only 標記應回到 4 筆,實得 ${probeHits(probeStory(''))}`)
  expect(probeHits(probeStory("tags: ['test-only'], ", "export const Reader: StoryObj = { name: '給人看', render: () => <ProbeForm /> }")) === probeAll,
    '小元件也被給人看的 story 用到 → 不算 test-only,應 4 筆')

  // 5. 重建後的 Rating:(a)(c)(d) 0 筆;(b) 只剩與 CreateProjectForm 逐字相同的表單底列(待拍板)
  const ratingNow = analyzeSource(RATING_STORY, readFileSync(join(repo, RATING_STORY), 'utf8'), instruments).hits
  const nonSpacing = ratingNow.filter((h) => h.rule !== 'hardcoded-spacing')
  expect(nonSpacing.length === 0, `重建後的 Rating (a)(c)(d) 應 0 筆,實得 ${keysOf(nonSpacing).join(' / ')}`)
  const spacing = ratingNow.filter((h) => h.rule === 'hardcoded-spacing')
  const canonicalFooters = readFileSync(join(repo, CANONICAL_FORM_FOOTER), 'utf8').split('\n').map((l) => l.trim())
  // 允許 0 筆:待決那題不論定成「刻意固定 8px(補逃生口)」或「改 token」,Rating 那一行都會消失,不必改本 selftest;
  // 只要多出任何一筆不是那行表單底列,就紅。
  expect(spacing.length <= 1 && spacing.every((h) => h.token === 'gap-2' && canonicalFooters.includes(h.text)),
    `重建後的 Rating (b) 最多只能剩與 ${CANONICAL_FORM_FOOTER} 表單底列逐字相同的那 1 筆,實得 ${keysOf(spacing).join(' / ')}`)

  // 6. 棘輪本身:數字變少允許;基準被手改(count ≠ hits)拒收;基準裡的檔不見了只提示
  // 2026-11-27(H2 + H3 + H4):每一行寫死間距都交給分類器判之後,儀器壞成「永遠說 micro」時合成新檔一筆 (b) 都不剩;
  // 第 2 步已記紅,後面的棘輪檢查要拿那一筆當樣本,這裡停下回報 false,不丟例外(meta-test 要的是紅,不是當掉)
  if (drift[0]?.rule !== 'hardcoded-spacing') {
    problems.push(`合成新檔第一筆應是 hardcoded-spacing(棘輪檢查的樣本),實得 ${keysOf(drift.slice(0, 1)).join('') || '0 筆'}`)
    log('✗ story-layer-drift-invariant --selftest 失敗:')
    for (const p of problems) log(`  · ${p}`)
    return false
  }
  const two =[{ ...drift[0] }, { ...drift[0], line: 9 }]
  const fakeBase = buildBaseline(new Map([[SYNTHETIC_DRIFT, two], ['packages/design-system/src/gone.stories.tsx', [{ ...drift[1], file: 'gone' }]]]))
  const lower = compareWithBaseline(new Map([[SYNTHETIC_DRIFT, [drift[0]]]]), fakeBase)
  expect(lower.increases.length === 0 && lower.decreases.length === 2, `數字變少應綠並列出 2 處可收緊,實得 +${lower.increases.length} / -${lower.decreases.length}`)
  expect(validateBaseline(fakeBase).length === 0, `buildBaseline 產出的基準應合法:${validateBaseline(fakeBase).join(';')}`)
  const tampered = structuredClone(fakeBase)
  tampered.files[SYNTHETIC_DRIFT]['hardcoded-spacing'].count = 5
  expect(validateBaseline(tampered).length > 0, '基準 count 被手改成與 hits 對不上時應拒收')
  const moved = compareWithBaseline(new Map([[SYNTHETIC_DRIFT, [...two, { ...drift[0], line: 10, text: '<div className="gap-4">' }]]]), fakeBase)
  expect(moved.increases.length === 1 && moved.increases[0].hits.length === 1 && moved.increases[0].hits[0].line === 10, `同檔多一筆時應只指出新增那一行(:10),實得 ${JSON.stringify(moved.increases.map((i) => i.hits.map((h) => h.line)))}`)
  // 6b. 手改基準的三種形狀(2026-10-01 審查):指紋不是 12 碼十六進位 → 拒收;替不在範圍的檔預留 → 傳 scope 時拒收;
  //     數字彼此一致的手改(多記一筆 + totals 跟著加)格式驗不出來 → 對 base 實測(auditBaselineAgainstBase)紅
  const badFp = structuredClone(fakeBase)
  badFp.files[SYNTHETIC_DRIFT]['hardcoded-spacing'].hits[0] = 'deadbeef'
  expect(validateBaseline(badFp).some((m) => m.includes('指紋格式')), '指紋不是 12 碼十六進位應拒收')
  expect(validateBaseline(fakeBase, { scope: [SYNTHETIC_DRIFT] }).some((m) => m.includes('gone.stories.tsx') && m.includes('不在目前的 story 範圍')), '傳了 scope 時,替不存在的檔記數字應拒收')
  expect(validateBaseline(fakeBase, { scope: [SYNTHETIC_DRIFT, 'packages/design-system/src/gone.stories.tsx'] }).length === 0, '檔都在範圍內時同一份基準應合法')
  const measuredBase = { perFile: new Map([[SYNTHETIC_DRIFT, two]]), counterPerFile: new Map() }
  const loosened = structuredClone(fakeBase)
  loosened.files[SYNTHETIC_DRIFT]['hardcoded-spacing'].count = 3
  loosened.files[SYNTHETIC_DRIFT]['hardcoded-spacing'].hits.push('0123456789ab')
  loosened.totals['hardcoded-spacing'] += 1
  expect(validateBaseline(loosened).length === 0, '數字一致的手改格式上合法(所以才需要對 base 實測)')
  const audit = auditBaselineAgainstBase(loosened, measuredBase)
  const plusOne = audit.problems.filter((pr) => pr.file === SYNTHETIC_DRIFT)
  expect(plusOne.length === 1 && plusOne[0].base === 2 && plusOne[0].committed === 3 && audit.problems.some((pr) => pr.file.endsWith('gone.stories.tsx') && pr.base === 0),
    `基準比 base 實測多一筆、替 base 沒有的檔記數字都應紅,實得 ${JSON.stringify(audit.problems)}`)
  const reserved = auditBaselineAgainstBase(buildBaseline(new Map([['packages/design-system/src/components/Future/future.stories.tsx', [drift[0]]]])), measuredBase)
  expect(reserved.problems.length === 1 && reserved.problems[0].base === 0, '替 base 沒有的檔預留額度應紅')
  expect(auditBaselineAgainstBase(buildBaseline(new Map([[SYNTHETIC_DRIFT, two]])), measuredBase).problems.length === 0, '與 base 實測一樣的基準不該紅')
  // 6b-2. 這次變更才引入的規則(base 的基準檔沒列它)→ 沒有更早的數字,列進 introduced、不擋;base 已經有的規則照樣紅
  const newRule = auditBaselineAgainstBase(loosened, measuredBase, RULE_IDS.filter((x) => x !== 'hardcoded-spacing'))
  expect(newRule.introduced.get('hardcoded-spacing') === 3 && newRule.problems.length === 1 && newRule.problems[0].key === 'div-heading', `base 沒有的規則應列進 introduced、不擋,別條照樣紅,實得 ${JSON.stringify([newRule.problems, [...newRule.introduced]])}`)
  expect(auditBaselineAgainstBase(loosened, measuredBase, RULE_IDS).problems.length === audit.problems.length, 'base 已經有的規則:多記的照樣紅')
  // 6c. 反例標記也進棘輪:基準記 0、目前 1 → 紅(要隨基準檔一起送審);記 1 → 綠;比 base 多只列 review、不擋
  const SYN_P = SYNTHETIC_DRIFT.replace(/\.stories\.tsx$/, '.principles.stories.tsx')
  const counterHit = { ...drift[0], file: SYN_P }
  const counterNow = new Map([[SYN_P, [counterHit]]])
  const counterNew = compareWithBaseline(new Map(), buildBaseline(new Map()), counterNow)
  expect(counterNew.increases.length === 1 && counterNew.increases[0].rule === COUNTER_KEY, `新增的反例標記應紅,實得 ${JSON.stringify(counterNew.increases.map((i) => i.rule))}`)
  const counterBase = buildBaseline(new Map(), counterNow)
  expect(validateBaseline(counterBase).length === 0 && compareWithBaseline(new Map(), counterBase, counterNow).increases.length === 0, '基準已記這個反例標記 → 綠')
  const counterAudit = auditBaselineAgainstBase(counterBase, { perFile: new Map(), counterPerFile: new Map() })
  expect(counterAudit.problems.length === 0 && counterAudit.review.length === 1, '反例標記比 base 多只列進 review,不擋(它本來就要人審)')
  expect(validateBaseline(buildBaseline(new Map(), new Map([[SYNTHETIC_DRIFT, [drift[0]]]]))).some((m) => m.includes('不收')), '展示層的檔不該有反例標記的數字')

  // 7. 掃到 0 檔 = 儀器失效(CLI 據此 exit 2);分層計數照檔名分(任一層 0 檔也是儀器失效)
  expect(scanTree({ repo, instruments, files: [] }).stats.files === 0, '空範圍應回 0 檔')
  const layerCount = scanTree({ repo, instruments, files: [RATING_STORY, LAYER_BEFORE_FIXTURES[0].story, LAYER_BEFORE_FIXTURES[1].story] }).stats.layers
  expect(layerCount.showcase === 1 && layerCount.principles === 1 && layerCount.anatomy === 1, `分層計數應各 1,實得 ${JSON.stringify(layerCount)}`)

  // 8. 分層兩面:同一段四條漂移 —— 設計原則層四條全紅;設計規格層 (a)(c)(d) 紅、這一段的 (b)(gap-4)不夠大不收;對基準比都是新檔新增
  const SYNTHETIC_PRINCIPLES = SYNTHETIC_DRIFT.replace(/\.stories\.tsx$/, '.principles.stories.tsx')
  const SYNTHETIC_ANATOMY = SYNTHETIC_DRIFT.replace(/\.stories\.tsx$/, '.anatomy.stories.tsx')
  /** 同一段漂移在設計規格層該紅的:gap-4 沒有大過 loose,不收;那一行 <p> 是頁面自己寫的說明,多一筆 (f) */
  const inAnatomyLayer = (keys) => keys.filter((k) => !k.startsWith('hardcoded-spacing'))
    .flatMap((k) => (k.startsWith('unknown-typography@') ? [k, `document-text@${/@(\d+):/.exec(k)[1]}:<p text-fg-muted>`] : [k]))
  const noSpacing = inAnatomyLayer(SYNTHETIC_DRIFT_EXPECTED)
  const inPrinciples = analyzeSource(SYNTHETIC_PRINCIPLES, SYNTHETIC_DRIFT_SOURCE, instruments).hits
  const inAnatomy = analyzeSource(SYNTHETIC_ANATOMY, SYNTHETIC_DRIFT_SOURCE, instruments).hits
  expect(keysOf(inPrinciples).join() === SYNTHETIC_DRIFT_EXPECTED.join(), `設計原則層應四條全紅(${SYNTHETIC_DRIFT_EXPECTED.join(' / ')}),實得 ${keysOf(inPrinciples).join(' / ')}`)
  expect(keysOf(inAnatomy).join() === noSpacing.join(), `設計規格層應紅 (a)(c)(d)(f)、不收 gap-4(${noSpacing.join(' / ')}),實得 ${keysOf(inAnatomy).join(' / ')}`)
  const layerCmp = compareWithBaseline(new Map([[SYNTHETIC_PRINCIPLES, inPrinciples], [SYNTHETIC_ANATOMY, inAnatomy]]), baseline)
  expect(layerCmp.increases.filter((i) => i.newFile && i.file === SYNTHETIC_PRINCIPLES).length === 4 && layerCmp.increases.filter((i) => i.newFile && i.file === SYNTHETIC_ANATOMY).length === 4,
    `新的原則層檔應 4 條新增、新的規格層檔應 4 條新增,實得 ${JSON.stringify(layerCmp.increases.map((i) => [i.file.split('/').pop(), i.rule]))}`)
  const fakeAnatomyBase = buildBaseline(new Map(), new Map([[SYNTHETIC_ANATOMY, [{ ...drift[0], file: SYNTHETIC_ANATOMY }]]]))
  expect(validateBaseline(fakeAnatomyBase).some((p) => p.includes('設計規格層不收')), '基準替設計規格層記反例標記的數字應拒收')
  // 8b. 設計規格層的 (b):上下疊的大距離紅,並排、小距離、token 0 筆(2026-12-22,BL-826)
  for (const [why, body, want] of [
    ['互動檢視的控制列 ↔ 預覽', '<div className="flex flex-col gap-6">x</div>', 'gap-6'],
    ['窄畫面疊起來的兩欄', '<div className="grid gap-8 lg:grid-cols-2">x</div>', 'gap-8'],
    ['明寫單欄', '<div className="grid grid-cols-1 lg:grid-cols-2 gap-8">x</div>', 'gap-8'],
    ['方向與距離寫在 cn() 的兩個字串', "<div className={cn('flex flex-col', 'gap-5')}>x</div>", 'gap-5'],
    ['space-y、上外距、任意值', '<div className="space-y-6 mt-8 mb-[20px]">x</div>', 'mb-[20px],mt-8,space-y-6'],
    ['inline style 明寫上下', '<div style={{ rowGap: 32, marginTop: 8 }}>x</div>', 'style.rowGap:32'],
    ['並排', '<div className="flex gap-8 items-start"><div className="grid grid-cols-2 gap-8">x</div></div>', ''],
    ['矩陣列之間、同塊裡的小距離', '<div className="flex flex-col gap-4 mt-3 p-10">x</div>', ''],
    ['讀 token', '<div className="flex flex-col gap-[var(--layout-space-loose)]">x</div>', ''],
  ]) {
    const got = analyzeSource(SYNTHETIC_ANATOMY, `export const X = () => (<section>\n  ${body}\n</section>)\n`, instruments).hits
    expect(got.every((h) => h.rule === 'hardcoded-spacing' && h.line === 2) && got.map((h) => h.token).sort().join() === want, `設計規格層「${why}」應是「${want || '0 筆'}」,實得「${keysOf(got).join(' / ') || '0 筆'}」`)
  }

  // 9. 反例標記兩面:同一段四條漂移,每條正上方都有合法 @story-counter-example —— 設計原則層 0 筆(放行 4);
  //    同一份搬到展示層 4 筆、設計規格層 4 筆(都說明標記只在原則層有效);理由太短 → 4 筆說明理由;
  //    標記與命中行之間隔一行非註解 → 仍紅;標記寫在命中的同一行 → 放行
  const counterOk = analyzeSource(SYNTHETIC_PRINCIPLES, SYNTHETIC_COUNTER_SOURCE, instruments)
  expect(counterOk.hits.length === 0 && counterOk.stats.counterExamples === 4, `原則層合法反例標記應全放行(0 筆、放行 4),實得 ${keysOf(counterOk.hits).join(' / ')}、放行 ${counterOk.stats.counterExamples}`)
  const counterShow = analyzeSource(SYNTHETIC_DRIFT, SYNTHETIC_COUNTER_SOURCE, instruments).hits
  const counterAnat = analyzeSource(SYNTHETIC_ANATOMY, SYNTHETIC_COUNTER_SOURCE, instruments).hits
  expect(keysOf(counterShow).join() === SYNTHETIC_COUNTER_EXPECTED.join() && counterShow.every((h) => h.note?.includes('只在設計原則層')),
    `反例標記搬到展示層應仍 4 筆並說明,實得 ${keysOf(counterShow).join(' / ')}`)
  expect(keysOf(counterAnat).join() === inAnatomyLayer(SYNTHETIC_COUNTER_EXPECTED).join() && counterAnat.every((h) => h.note?.includes('只在設計原則層')),
    `反例標記搬到設計規格層應仍 4 筆並說明,實得 ${keysOf(counterAnat).join(' / ')}`)
  const shortReason = analyzeSource(SYNTHETIC_PRINCIPLES, SYNTHETIC_COUNTER_SOURCE.replace(/@story-counter-example: [^*]*\*\//g, '@story-counter-example: ❌ */'), instruments).hits
  expect(keysOf(shortReason).join() === SYNTHETIC_COUNTER_EXPECTED.join() && shortReason.every((h) => h.note?.includes('理由')), `反例標記理由太短應仍 4 筆並說明,實得 ${keysOf(shortReason).join(' / ')}`)
  const gapped = [
    'export const Card = () => (<div>',
    '  {/* @story-counter-example: ❌ 反例:隔了一行非註解就不算數 */}',
    '  <span className="text-caption">說明</span>',
    '  <div className="flex flex-col p-4">內容</div>',
    '  <div className="flex flex-col p-4">{/* @story-counter-example: ❌ 反例:寫在同一行照樣算數 */}內容</div>',
    '</div>)',
    '',
  ].join('\n')
  const gappedKeys = analyzeSource(SYNTHETIC_PRINCIPLES, gapped, instruments).hits.map((h) => `${h.rule}@${h.line}`).join()
  expect(gappedKeys === 'hardcoded-spacing@4', `隔一行非註解的反例標記不算數(:4 紅)、同一行的算數(:5 不紅),實得 ${gappedKeys}`)

  // 10. 2026-10-01 掃除前的真檔(a89b6610):以真實路徑分析,在原本那幾行紅;對已提交的基準比都是新增
  for (const fx of LAYER_BEFORE_FIXTURES) {
    const raw = readFileSync(join(repo, fx.fixture))
    expect(gitBlobId(raw) === fx.blob, `對照組 fixture ${fx.fixture} 不是掃除前的原檔(blob ${gitBlobId(raw)} ≠ ${fx.blob})`)
    const got = analyzeSource(fx.story, raw.toString('utf8'), instruments).hits
    expect(keysOf(got).join() === fx.expected.join(), `掃除前的 ${fx.story.split('/').pop()} 應恰好 ${fx.expected.join(' / ')},實得 ${keysOf(got).join(' / ')}`)
    const cmp = compareWithBaseline(new Map([[fx.story, got]]), baseline)
    const wantRules = [...new Set(fx.expected.map((k) => k.slice(0, k.indexOf('@'))))].sort()
    expect(JSON.stringify(cmp.increases.map((i) => i.rule).sort()) === JSON.stringify(wantRules), `掃除前的 ${fx.story.split('/').pop()} 對基準比應在 ${wantRules.join(' / ')} 紅,實得 ${cmp.increases.map((i) => i.rule).join(' / ')}`)
    if (layerOf(fx.story) === 'anatomy') {
      // 同一份原文當展示層看,寫死間距一大把 —— 證明規格層只有兩筆 (b) 是範圍,不是儀器瞎了
      const asShowcase = analyzeSource(SYNTHETIC_DRIFT, raw.toString('utf8'), instruments).hits.filter((h) => h.rule === 'hardcoded-spacing')
      expect(asShowcase.length >= 10, `同一份規格層原文當展示層看應有 ≥ 10 筆寫死間距,實得 ${asShowcase.length}`)
    }
  }

  // 11. 偵測面(2026-10-01 審查的漏洞,兩面對照):每格「漏洞寫法 → 紅」配一格「合法寫法 → 0 筆」
  const one = (rel, body) => analyzeSource(rel, ['export const X = () => (<div>', ...body, '</div>)', ''].join('\n'), instruments).hits
  const holeKeys = (rel, body) => keysOf(one(rel, body)).join()
  expect(holeKeys(SYNTHETIC_DRIFT, ['  <div className="flex flex-col" style={{ gap: 16, paddingBottom: \'24px\' }}>x</div>']) === 'hardcoded-spacing@2:style.gap:16,hardcoded-spacing@2:style.paddingBottom:24px',
    `inline style 寫死的間距應紅,實得 ${holeKeys(SYNTHETIC_DRIFT, ['  <div className="flex flex-col" style={{ gap: 16, paddingBottom: \'24px\' }}>x</div>'])}`)
  expect(holeKeys(SYNTHETIC_DRIFT, ['  <div style={{ gap: \'var(--layout-space-loose)\', padding: 0, width: 280, gridTemplateColumns: \'44px 1fr\' }}>x</div>']) === '',
    'inline style 讀 token、0、非間距屬性不該紅')
  expect(holeKeys(SYNTHETIC_DRIFT, ['  <div className="flex flex-col gap-[1rem] p-[1.5rem] m-100">x</div>']) === 'hardcoded-spacing@2:gap-[1rem],hardcoded-spacing@2:m-100,hardcoded-spacing@2:p-[1.5rem]',
    `rem 任意值與三位數刻度應紅,實得 ${holeKeys(SYNTHETIC_DRIFT, ['  <div className="flex flex-col gap-[1rem] p-[1.5rem] m-100">x</div>'])}`)
  const varSrc = (name, value) => [`const ${name} = '${value}'`, `export const X = () => (<div className={${name}}>x</div>)`, ''].join('\n')
  expect(keysOf(analyzeSource(SYNTHETIC_DRIFT, varSrc('rowLayout', 'flex flex-col gap-12'), instruments).hits).join() === 'hardcoded-spacing@1:gap-12', '名字不帶 class 的變數裡的一串 utility 應紅')
  // 只有一個字的常數:當資料用(畫成文字)→ 不是 class;被拿去當 class 用(className / cn() 參數)→ 是 class(2026-10-06 審查的洞)
  const dataConst = ["const tokenName = 'gap-2'", 'export const X = () => (<code>{tokenName}</code>)', ''].join('\n')
  expect(analyzeSource(SYNTHETIC_DRIFT, dataConst, instruments).hits.length === 0, '變數裡只有一個字、當資料畫出來(token 名)不當 class 字串')
  const padConst = ["const pad = 'p-6'", "export const X = () => (<div className={cn('flex flex-col', pad)}>x</div>)", ''].join('\n')
  expect(keysOf(analyzeSource(SYNTHETIC_DRIFT, padConst, instruments).hits).join() === 'hardcoded-spacing@1:p-6', `被 cn() 拿去當 class 的單字常數應紅,實得 ${keysOf(analyzeSource(SYNTHETIC_DRIFT, padConst, instruments).hits).join()}`)
  expect(keysOf(analyzeSource(SYNTHETIC_DRIFT, varSrc('rowGap', 'gap-12'), instruments).hits).join() === 'hardcoded-spacing@1:gap-12', '被 className={…} 拿去用的單字常數應紅')
  expect(holeKeys(SYNTHETIC_DRIFT, ['  <div className="flex flex-col gap-12 after:content-[\'註\']">x</div>']) === 'hardcoded-spacing@2:gap-12', '任意值裡的中文不該讓整串 class 隱形')
  // 12. 標記只認註解(2026-10-01 審查):寫在字串屬性裡不算;「{/* 標記 */}<div>」只放行自己那一行;逃生口沒寫理由不算;多行註解的最後一行在正上方 → 算
  expect(holeKeys(SYN_P, ['  <div className="flex flex-col gap-12" title="@story-counter-example: 看起來像理由的字">x</div>']) === 'hardcoded-spacing@2:gap-12', '字串屬性裡的反例標記不算數')
  expect(holeKeys(SYNTHETIC_DRIFT, ['  <div className="flex flex-col gap-12" data-x="@layout-space-magic-ok: 看起來像理由的字">x</div>']) === 'hardcoded-spacing@2:gap-12', '字串屬性裡的逃生口不算數')
  const sameLine = one(SYN_P, ['  {/* @story-counter-example: ❌ 反例:一個標記只管自己這一行 */}<div className="flex flex-col gap-12">x</div>', '  <div className="flex flex-col gap-8">x</div>'])
  expect(keysOf(sameLine).join() === 'hardcoded-spacing@3:gap-8', `「標記 + 程式碼」同一行只放行自己,下一行仍紅,實得 ${keysOf(sameLine).join()}`)
  const escSameLine = one(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: 一個逃生口只管自己這一行 */}<div className="flex flex-col gap-12">x</div>', '  <div className="flex flex-col gap-8">x</div>'])
  expect(keysOf(escSameLine).join() === 'hardcoded-spacing@3:gap-8', `逃生口同一行只放行自己,下一行仍紅,實得 ${keysOf(escSameLine).join()}`)
  const emptyEsc = one(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: */}', '  <div className="flex flex-col gap-12">x</div>'])
  expect(keysOf(emptyEsc).join() === 'hardcoded-spacing@3:gap-12' && emptyEsc[0].note?.includes('理由'), `沒寫理由的逃生口應紅並說明,實得 ${keysOf(emptyEsc).join()}`)
  expect(holeKeys(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: 跨兩行的註解,', '      最後一行在正上方 */}', '  <div className="flex flex-col gap-12">x</div>']) === '', '多行註解最後一行在正上方 → 逃生口有效')
  expect(holeKeys(SYNTHETIC_DRIFT, ['  {/* JSX 文字裡的 // 不是註解 */}', '  <p>網址 https://example.com // @layout-space-magic-ok: 文字不是註解</p>', '  <div className="flex flex-col gap-12">x</div>']) === 'hardcoded-spacing@4:gap-12', 'JSX 文字裡的「// 標記」不算註解')

  // 13. 反例標記的真實形狀(設計原則層手刻 flex label/value 列 py-1):沒標 → 1 筆;正上方標反例 → 0 筆(放行 1);
  //     空理由 → 1 筆並說明理由;同一份標好的原文搬到展示層 → 1 筆並說明「只在設計原則層」
  const kvRow = (marker) => [
    'export const KvWrong = () => (<dl className="flex flex-col">',
    ...(marker === null ? [] : [`  {/* @story-counter-example:${marker} */}`]),
    '  <div className="flex justify-between py-1"><dt>負責人</dt><dd>陳美惠</dd></div>',
    '</dl>)',
    '',
  ].join('\n')
  const kvBare = analyzeSource(SYN_P, kvRow(null), instruments)
  const kvMarked = analyzeSource(SYN_P, kvRow(' 反例:手刻 flex label/value 列,本則教的正是改用 DescriptionList'), instruments)
  const kvEmpty = analyzeSource(SYN_P, kvRow(' '), instruments).hits
  const kvShowcase = analyzeSource(SYNTHETIC_DRIFT, kvRow(' 反例:手刻 flex label/value 列,本則教的正是改用 DescriptionList'), instruments).hits
  expect(keysOf(kvBare.hits).join() === 'hardcoded-spacing@2:py-1', `手刻 label/value 列沒標反例應 1 筆(:2 py-1),實得 ${keysOf(kvBare.hits).join()}`)
  expect(kvMarked.hits.length === 0 && kvMarked.stats.counterExamples === 1, `正上方合法反例標記應放行(0 筆、放行 1),實得 ${keysOf(kvMarked.hits).join()} / 放行 ${kvMarked.stats.counterExamples}`)
  expect(keysOf(kvEmpty).join() === 'hardcoded-spacing@3:py-1' && kvEmpty[0].note?.includes('理由'), `空理由的反例標記應仍 1 筆並說明,實得 ${keysOf(kvEmpty).join()}`)
  expect(keysOf(kvShowcase).join() === 'hardcoded-spacing@3:py-1' && kvShowcase[0].note?.includes('只在設計原則層'), `同一份搬到展示層應仍 1 筆並說明層,實得 ${keysOf(kvShowcase).join()}`)

  // 14. @layout-space-magic-ok 兩面(508 個標記靠的「正上方一行」契約):正上方 → 0 筆;隔一行程式碼 → 1 筆;理由「短」→ 1 筆
  const escAbove = holeKeys(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: 夾具 —— 刻意固定的 16px 卡片內距 */}', '  <div className="flex flex-col p-4">x</div>'])
  const escGapped = holeKeys(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: 夾具 —— 刻意固定的 16px 卡片內距 */}', '  <span className="text-caption">中間隔了一行程式碼</span>', '  <div className="flex flex-col p-4">x</div>'])
  const escShort = holeKeys(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: 短 */}', '  <div className="flex flex-col p-4">x</div>'])
  expect(escAbove === '', `逃生口在正上方應放行,實得 ${escAbove}`)
  expect(escGapped === 'hardcoded-spacing@4:p-4', `逃生口與命中行之間隔一行程式碼不算數(:4 紅),實得 ${escGapped}`)
  expect(escShort === 'hardcoded-spacing@3:p-4', `逃生口理由太短(「短」)不算數(:3 紅),實得 ${escShort}`)

  // 14b. (c) 收 <p>(2026-10-06):同一行加粗標題級 p 後接區塊 → 1 筆;後面只接說明文字 → 0 筆
  expect(cKeys(nameRow('p', '', component)) === 'div-heading@3', `<p> 畫成標題(後接元件)應算標題,實得 ${cKeys(nameRow('p', '', component))}`)
  expect(cKeys(nameRow('p', '', caption)) === '', `<p> 名稱 + 說明(後面只接文字)不該算標題,實得 ${cKeys(nameRow('p', '', caption))}`)

  // 15. (c) 盲點兩面:helper 的 <div 標題字級 加粗>{title}</div> 後面接 {children}(或 props.children)→ 1 筆;只接 {note} 文字 → 0 筆
  const ruleHelper = (follower) => [
    'export const Rule = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (',
    '  <div className="mb-[var(--layout-space-loose)]">',
    '    <div className="text-body font-medium">{title}</div>',
    `    ${follower}`,
    '  </div>',
    ')',
    '',
  ].join('\n')
  expect(cKeys(ruleHelper('{children}')) === 'div-heading@3', `標題 div 後面接 {children} 應算標題,實得 ${cKeys(ruleHelper('{children}'))}`)
  expect(cKeys(ruleHelper('{props.children}')) === 'div-heading@3', `標題 div 後面接 {props.children} 應算標題,實得 ${cKeys(ruleHelper('{props.children}'))}`)
  expect(cKeys(ruleHelper('{note}')) === '', `標題 div 後面只接 {note} 文字是名稱 + 說明,不該算,實得 ${cKeys(ruleHelper('{note}'))}`)

  // 16. 例外標記綁的出處:@story-counter-example 的原文不見了 → 儀器失效;原文都在 → 不擲
  const realRead = (rel) => { const at = join(repo, rel); return existsSync(at) ? readFileSync(at, 'utf8') : null }
  const quoteThrows = (read) => { try { verifyMarkerSources(read); return null } catch (error) { return error } }
  expect(quoteThrows(realRead) === null, `目前的出處原文應都在,實得 ${quoteThrows(realRead)?.message}`)
  for (const doc of COUNTER_EXAMPLE_SOURCES) {
    const gone = quoteThrows((rel) => (rel === doc.spec ? realRead(rel).split(doc.quote).join('') : realRead(rel)))
    expect(gone instanceof InstrumentError && gone.message.includes('@story-counter-example'), `${doc.spec} 拿掉「${doc.quote}」應儀器失效,實得 ${gone?.message ?? '沒擲'}`)
  }

  // 17. 2026-10-06 審查的偵測洞(兩面對照:每格「漏洞寫法 → 紅」配「合法寫法 → 0 筆」)
  const holes = [
    ['2xl: 響應式前綴不讓整串隱形', ['  <div className="flex flex-col gap-12 2xl:gap-16">x</div>'], 'hardcoded-spacing@2:gap-12,hardcoded-spacing@2:gap-16'],
    ['className 夾一個中文字不讓整串隱形', ['  <div className="flex flex-col gap-12 卡片">x</div>'], 'hardcoded-spacing@2:gap-12'],
    ['style 物件 as CSSProperties', ['  <div style={{ gap: 16, padding: 24 } as React.CSSProperties}>x</div>'], 'hardcoded-spacing@2:style.gap:16,hardcoded-spacing@2:style.padding:24'],
    ['style 樣板字串 `${24}px`', ['  <div style={{ padding: `${24}px` }}>x</div>'], 'hardcoded-spacing@2:style.padding:24px'],
    ['style token 夾字面值', ["  <div style={{ padding: 'var(--layout-space-tight) 24px' }}>x</div>"], 'hardcoded-spacing@2:style.padding:var(--layout-space-tight) 24px'],
    ['任意屬性 [gap:12px]', ['  <div className="flex flex-col [gap:12px]">x</div>'], 'hardcoded-spacing@2:[gap:12px]'],
    ['跨三行的 div 標題(文字自己一行)', ['  <div className="text-h6 font-semibold">', '    本月營收', '  </div>', '  <Chart data={[]} />'], 'div-heading@2:<div text-h6 font-semibold>'],
    ['同一行有 Separator,別的元素的間距照算;分隔線自己的 class 不算', ['  <div className="flex items-center gap-3"><Separator orientation="vertical" className="h-6 mx-1" /></div>'], 'hardcoded-spacing@2:gap-3'],
  ]
  for (const [why, body, want] of holes) expect(holeKeys(SYNTHETIC_DRIFT, body) === want, `${why}:應 ${want},實得 ${holeKeys(SYNTHETIC_DRIFT, body)}`)
  const holeControls = [
    ['style 讀 token / calc() / 只有 0', ["  <div style={{ padding: 'var(--layout-space-loose)', margin: '0 auto', gap: 'calc(var(--x) * 2)' }}>x</div>"]],
    ['任意屬性讀 token', ['  <div className="flex flex-col [gap:var(--layout-space-tight)]">x</div>']],
    ['分隔線元件自己的 class', ['  <Separator className="my-2" />']],
    ['跨行、只接說明文字(名稱 + 說明)', ['  <div className="flex flex-col">', '    <div className="text-body font-medium">', '      陳美惠', '    </div>', '    <div className="text-caption">產品設計師</div>', '  </div>']],
  ]
  for (const [why, body] of holeControls) expect(holeKeys(SYNTHETIC_DRIFT, body) === '', `${why}:應 0 筆,實得 ${holeKeys(SYNTHETIC_DRIFT, body)}`)
  // cn() / cva() 參數本身就是 class 位置:結果交給名字不帶 class、也不在 className 裡的屬性時,只有 cn() 能證明它是 class(2026-10-06 突變 W9)
  const cnOnly = ["const surface = cn('flex flex-col', 'gap-12')", 'export const X = () => (<Panel surfaceProps={{ tone: surface }} />)', ''].join('\n')
  expect(keysOf(analyzeSource(SYNTHETIC_DRIFT, cnOnly, instruments).hits).join() === 'hardcoded-spacing@1:gap-12', `只有 cn() 證明是 class 的單字也要紅,實得 ${keysOf(analyzeSource(SYNTHETIC_DRIFT, cnOnly, instruments).hits).join()}`)
  const constStyle = ['const cardStyle = { padding: 24 }', 'const base = { gap: 16 }', 'export const X = () => (<div style={{ ...base, ...cardStyle }}>x</div>)', 'export const Y = () => (<div style={cardStyle}>y</div>)', ''].join('\n')
  expect(keysOf(analyzeSource(SYNTHETIC_DRIFT, constStyle, instruments).hits).join() === 'hardcoded-spacing@1:style.padding:24,hardcoded-spacing@2:style.gap:16',
    `style 物件放在常數 / 展開進來 → 在常數那一行紅、同一個常數用兩次只算一筆,實得 ${keysOf(analyzeSource(SYNTHETIC_DRIFT, constStyle, instruments).hits).join()}`)
  // 2xl: 前綴也要走「名字推出來的」路徑(class 名的變數 / 資料欄位)—— 上面 holes 第一格是直接 className,
  // 不經 looksLikeClassList,拿掉 2xl: 修正它照樣綠(2026-10-07 複驗突變 D1);這兩格才綁得住那個修正。
  for (const [why, src] of [
    ['class 名的變數', ["const rowClasses = 'flex flex-col gap-12 2xl:gap-16'", 'export const X = () => (<div>x</div>)', '']],
    ['資料欄位的 className', ["const rows = [{ className: 'flex flex-col gap-12 2xl:gap-16' }]", 'export const X = () => (<div>x</div>)', '']],
  ]) {
    const got = keysOf(analyzeSource(SYNTHETIC_DRIFT, src.join('\n'), instruments).hits).join()
    expect(got === 'hardcoded-spacing@1:gap-12,hardcoded-spacing@1:gap-16', `2xl: 前綴經${why}也要紅,實得 ${got}`)
  }

  // 18. @layout-space-magic-ok 進棘輪(2026-10-06 審查:逃生口原本無上限):放行的字記進 stats.escapeHits;基準記 0、目前 1 → 紅;
  //     基準記 1 → 綠;比 base 多只列 review(要隨基準檔送審);分類器本來就放行的 micro 行不算;理由數 code point
  const escOne = analyzeSource(SYNTHETIC_DRIFT, ['export const X = () => (<div>', '  {/* @layout-space-magic-ok: 夾具 —— 刻意固定的 16px 卡片內距 */}', '  <div className="flex flex-col p-4">x</div>', '</div>)', ''].join('\n'), instruments)
  expect(escOne.hits.length === 0 && escOne.stats.escapeHits.length === 1 && escOne.stats.escapeHits[0].token === 'p-4', `逃生口放行的字應記一筆(p-4),實得 ${JSON.stringify(escOne.stats.escapeHits.map((h) => h.token))}`)
  const escMicro = analyzeSource(SYNTHETIC_DRIFT, ['export const X = () => (<div>', '  {/* @layout-space-magic-ok: 夾具 —— 行內 micro 本來就會被分類器放行 */}', '  <span className="inline-flex items-center gap-1">3 位成員</span>', '</div>)', ''].join('\n'), instruments)
  expect(escMicro.hits.length === 0 && escMicro.stats.escapeHits.length === 0, `分類器本來就放行的 micro 行,逃生口不消耗額度,實得 ${escMicro.stats.escapeHits.length}`)
  const escNow = new Map([[SYNTHETIC_DRIFT, escOne.stats.escapeHits]])
  const escNew = compareWithBaseline(new Map(), buildBaseline(new Map()), new Map(), escNow)
  expect(escNew.increases.length === 1 && escNew.increases[0].rule === ESCAPE_KEY, `新增的逃生口放行應紅,實得 ${JSON.stringify(escNew.increases.map((i) => i.rule))}`)
  const escBase = buildBaseline(new Map(), new Map(), escNow)
  expect(validateBaseline(escBase).length === 0 && compareWithBaseline(new Map(), escBase, new Map(), escNow).increases.length === 0, '基準已記這個逃生口 → 綠')
  const escAudit = auditBaselineAgainstBase(escBase, { perFile: new Map(), counterPerFile: new Map(), escapePerFile: new Map() })
  expect(escAudit.problems.length === 0 && escAudit.review.length === 1 && escAudit.review[0].key === ESCAPE_KEY, '逃生口比 base 多只列 review(隨基準檔送審),不擋')
  const emojiEsc = holeKeys(SYNTHETIC_DRIFT, ['  {/* @layout-space-magic-ok: 😀😀😀 */}', '  <div className="flex flex-col p-4">x</div>'])
  expect(emojiEsc === 'hardcoded-spacing@3:p-4', `理由數的是字(3 個 emoji 不是 6 個字),實得 ${emojiEsc}`)

  // base 候選(2026-11-20):本機只認 origin/main;跟自己比(HEAD)與本地 main 分支都不是 PR 會被比的 base
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const localCandidates = baseCandidates([], {})
  expect(same(localCandidates, ['origin/main']), `本機的 base 候選只能是 origin/main(不退回本地 main / HEAD),實得 ${JSON.stringify(localCandidates)}`)
  expect(baseCandidates([], { CI: 'true', GITHUB_BASE_REF: 'release' })[0] === 'origin/release', 'CI 的 PR 先比 origin/<GITHUB_BASE_REF>')
  expect(baseCandidates([], { CI: 'true' })[0] === 'HEAD^', 'CI 上的 push 先比 HEAD^')
  expect(same(baseCandidates(['--base=abc123'], {}), ['abc123']) && same(baseCandidates(['--base=abc123'], { CI: 'true' }), ['abc123']), '--base= 只認指定的那一個')
  expect(![{}, { CI: 'true' }, { CI: 'true', GITHUB_BASE_REF: 'main' }].some((env) => baseCandidates([], env).includes('HEAD')), '沒有明確指定時,任何環境的候選都不含 HEAD(跟自己比)')

  // (e) 列留白(2026-12-10,清單列一包):列裡直接放了頭像 / 名字零件卻手寫上下留白 → 紅,逃生口不放行、不進基準;兩面對照
  const rowPad = (layerFile, body) => analyzeSource(layerFile, ['export const S = () => (', ...body, ')'].join('\n'), instruments).stats.rowPadding.map((h) => `${h.line}:${h.token}`).join(' / ')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <li className="flex gap-3 px-4 py-2"><ItemAvatar mode="block" /><ItemContent label="a" description="b" /></li>']) === '2:py-2', `列裡有 ItemAvatar / ItemContent 又寫 py-2 應紅,實得 ${rowPad(SYNTHETIC_DRIFT, ['  <li className="flex gap-3 px-4 py-2"><ItemAvatar mode="block" /><ItemContent label="a" description="b" /></li>'])}`)
  expect(rowPad(SYNTHETIC_DRIFT, ['  <>', '  {/* @layout-space-magic-ok: 精簡列上下 8px 沿用已發布值 */}', '  <div className="flex gap-3 px-3 py-2"><ItemContent label="a" /></div>', '  </>']) === '4:py-2', '逃生口不放行列留白')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <div className={cn("flex gap-3", ok && "pt-[calc(var(--field-height-md)/4)]")}>{avatar && <ItemAvatar />}<span>a</span></div>']) === '2:pt-[calc(var(--field-height-md)/4)]', '包在運算式裡的頭像零件 + cn() 裡的任意值上下留白也算')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <li className={cn("flex gap-3 px-4", ROW_TEXT_PADDING.reading.md)}><ItemAvatar mode="block" /><ItemContent label="a" description="b" /></li>']) === '', '用 ROW_TEXT_PADDING(識別字)的列 0 筆')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <div className="flex flex-col p-4 py-0"><ul><li className="flex gap-3"><ItemContent label="a" /></li></ul></div>']) === '', '零件不在直接子層(面板的內距)0 筆;py-0 = 不留,合法')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <HoverCardContent className="p-4"><ItemContent label="a" /></HoverCardContent>']) === '', 'DS 元件(卡片)的內距不是列 0 筆')
  expect(rowPad(SYNTHETIC_ANATOMY, ['  <div className="flex gap-3 py-2"><ItemContent label="a" /></div>']) === '', '設計規格層(量測矩陣)不收,同 (b)')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <div className="flex gap-3 py-2"><Avatar /><span>a</span></div>']) === '', '不是頭像 / 名字零件(原生 Avatar + span)不收 —— 那一類歸 (b)')
  // 個人卡標頭(單獨一排大頭像,名字那一欄用 minHeight 撐到頭像高)是卡片的內距,不是列;放進名單照舊紅
  const profile = '<Avatar size={64} /><ItemContent label="陳志明" description="北區業務" style={{ minHeight: 64 }} />'
  expect(rowPad(SYNTHETIC_DRIFT, [`  <div className="flex items-start gap-3 px-4 py-3">${profile}</div>`]) === '', '個人卡標頭的內距 0 筆')
  expect(rowPad(SYNTHETIC_DRIFT, [`  <ul>{people.map((p) => <li key={p.id} className="flex items-start gap-3 px-4 py-3">${profile}</li>)}</ul>`]) === '2:py-3', '名單裡同樣的寫法仍是列')
  // (g) 範例要是真實情境(2026-12-23,BL-891):修前三個真形狀紅,標 test-only / 修後 0 筆
  const reality = (...body) => analyzeSource(SYNTHETIC_DRIFT, body.join('\n'), instruments).stats.reality.map((h) => `${h.line}:${h.kind}`).join(' / ')
  const longTitle = (tags) => reality(`export const LongGroupTitles = { ${tags}name: '群組標題過長', render: () => <Demo /> }`)
  expect(longTitle('') === '1:extreme' && longTitle("tags: ['test-only'], ") === '', '名字說極端狀況:公開 → 紅、test-only → 0 筆')
  const badges = (second, tags = '') => reality('function Nav() {', '  return <ul><SidebarMenuBadge count={12} variant="high" /><SidebarMenuBadge count={3} variant="' + second + '" /></ul>', '}', `export const NavCount = { ${tags}name: '收件匣未讀數', render: () => <Nav /> }`)
  expect(badges('medium') === '2:badge-mix' && badges('high') === '' && badges('medium', "tags: ['test-only'], ") === '', '側欄徽章:兩種 → 紅、同一種 → 0 筆、test-only → 0 筆')
  const plus = (before) => reality('export const Readers = {', "  name: '已讀名單',", `  render: () => <div className="flex">${before}<OverflowIndicator count={7}>{names}</OverflowIndicator></div>,`, '}')
  expect(plus('') === '3:lone-plus' && plus('<span>已讀</span>') === '3:lone-plus', '「+N」單獨擺、或前面只有字(2026-12-23 給 user 看的那張)→ 紅')
  expect(plus('<Avatar alt="林雅婷" />') === '' && plus('{people.map((p) => <PersonAvatar key={p.id} />)}') === '' && plus('<Tag>前端</Tag>') === '', '前面有頭像或標籤 → 0 筆')

  // (h) 框住示範的外框寫死內距(2026-12-23,BL-873):修前真形狀三層都紅,換成 token 0 筆;不是外框的 0 筆
  const frames = (rel, ...body) => analyzeSource(rel, body.join('\n'), instruments).stats.demoFrames.map((h) => `${h.line}:${h.token}`).join(' / ')
  const frame = (cls, before = '') => ['export const Sizes = { render: () => (', '  <>', `  ${before}`, `  <div className=${cls}><Tabs /></div>`, '  </>', ') }']
  const FRAME_BEFORE = '"border border-border rounded-md p-4 max-w-2xl"'
  for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_ANATOMY]) {
    for (const [why, cls, want] of [
      ['修前的外框 p-4', FRAME_BEFORE, '4:p-4'],
      ['1px 虛線外框', '"border border-dashed border-divider rounded-md p-5"', '4:p-5'],
      ['分邊寫', '"border border-border rounded-md py-3 pr-3"', '4:py-3 / 4:pr-3'],
      ['任意值與響應式前綴', '"border rounded-lg md:p-[24px]"', '4:p-[24px]'],
      ['cn() 分兩段', "{cn('border border-border rounded-md', wide && 'p-6')}", '4:p-6'],
      ['樣板字串', '{`border border-border rounded-md p-4 ${containerClass}`}', '4:p-4'],
      ['四邊 loose', '"border border-border rounded-md p-[var(--layout-space-loose)]"', ''],
      ['上方 tight', '"border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]"', ''],
      ['小標籤的內距(12px 以下)', '"border border-border rounded-md px-2 py-1"', ''],
      ['只有分隔線', '"border-b border-border rounded-md p-4"', ''],
      ['沒有圓角', '"border border-border p-4"', ''],
      ['放大的結構圖', '"border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5"', ''],
      ['檢閱器的預覽台(修前)', '"px-10 py-8 rounded-md bg-canvas border border-divider"', '4:px-10 / 4:py-8'],
      ['檢閱器的預覽台(修後)', '"p-[var(--layout-space-loose)] rounded-md bg-canvas border border-divider"', ''],
    ]) expect(frames(rel, ...frame(cls)) === want, `(h) ${why}(${rel})應「${want}」,實得「${frames(rel, ...frame(cls))}」`)
  }
  const splitFrame = (inset, usage) => frames(SYNTHETIC_ANATOMY, inset, 'export const Sizes = { render: () => (', `  <div className={${usage}}><Tabs /></div>`, ') }')
  const usedInset = '`border border-border rounded-md ${frameInset}`'
  expect(splitFrame("const frameInset = wrap ? 'p-3' : 'py-3'", usedInset) === '1:p-3 / 1:py-3', `(h) 內距放在常數裡應紅在常數那一行,實得「${splitFrame("const frameInset = wrap ? 'p-3' : 'py-3'", usedInset)}」`)
  expect(splitFrame("const frameInset = wrap ? 'p-[var(--layout-space-loose)]' : ''", usedInset) === '', '(h) 常數換成 token 0 筆')
  expect(splitFrame("const BOX = { frame: 'border rounded-md p-4', note: 'p-8' }", 'BOX.frame') === '1:p-4', '(h) 物件常數只看用到的那一格')
  expect(frames(SYNTHETIC_ANATOMY, ...frame(FRAME_BEFORE, '{/* @layout-space-magic-ok: 畫的是選單裡的一列,不是外框 */}')) === '', '(h) 有理由的標記放行')
  expect(frames(SYNTHETIC_ANATOMY, ...frame(FRAME_BEFORE, '{/* @layout-space-magic-ok: 一列 */}')) === '4:p-4', '(h) 理由太短仍紅')
  expect(frames(SYNTHETIC_ANATOMY, "export const Probe = { tags: ['test-only'], render: () => (", `  <div className=${FRAME_BEFORE}><Tabs /></div>`, ') }') === '', '(h) test-only 0 筆')

  // (e) 第二種:列的左右借欄位的 --field-px(2026-12-12,BL-456)—— 修前真形狀(item-anatomy.stories.tsx「Same-row consistency」精簡列、circular-progress 原則頁載入列)紅,
  // 修後的 px-[var(--layout-space-loose)]、選單的 var(--item-px,var(--field-px))、欄位控件(子層沒有列零件)、設計規格層 0 筆
  const fieldPxRow = (body) => rowPad(SYNTHETIC_DRIFT, body)
  const compactRowBefore = ['  <div className={cn(\'flex max-w-xl items-start gap-3 rounded-md border border-border bg-surface px-[var(--field-px)]\', ROW_TEXT_PADDING.scanning.md)}><ItemContent className="flex-1" label="季度預算.xlsx" description="陳志明 · 昨天更新" mode="scanning" /><ItemSuffix /></div>']
  expect(fieldPxRow(compactRowBefore) === '2:px-[var(--field-px)]', `修前精簡列(左右 --field-px)應紅,實得「${fieldPxRow(compactRowBefore)}」`)
  expect(fieldPxRow(['  <ul>{items.map((i) => (', '    <li key={i} className={cn(\'flex items-start gap-2 border border-border rounded-md px-[var(--field-px)]\', ROW_TEXT_PADDING.reading.md)}><ItemPrefix /><ItemContent label="a" /></li>', '  ))}</ul>']) === '3:px-[var(--field-px)]', '修前載入列(map 裡的 li、ItemPrefix + ItemContent)應紅')
  expect(fieldPxRow(['  <>', '  {/* @layout-space-magic-ok: 左右沿用欄位那一段 12px */}', '  <div className="flex gap-3 pl-[var(--field-px)] pr-4"><ItemContent label="a" /></div>', '  </>']) === '4:pl-[var(--field-px)]', '逃生口不放行;只有一邊(pl-)也算')
  expect(fieldPxRow(['  <div className={cn(\'flex max-w-xl items-start gap-3 rounded-md border border-border bg-surface px-[var(--layout-space-loose)]\', ROW_TEXT_PADDING.scanning.md)}><ItemContent label="a" /><ItemSuffix rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem" /></div>']) === '', '修後 px-[var(--layout-space-loose)] 0 筆')
  expect(fieldPxRow(['  <div className="flex gap-2 px-(--field-px) sm:px-(length:--field-px)"><ItemContent label="a" /></div>']) === '2:px-(--field-px) / 2:px-(length:--field-px)', '圓括號寫法同一件事,一樣應紅')
  expect(fieldPxRow(['  <div className="flex gap-2 px-[var(--item-px,var(--field-px))]"><ItemContent label="a" /></div>']) === '', '選單列吃 --item-px(預設落回 --field-px)0 筆')
  expect(fieldPxRow(['  <div className="flex items-center gap-2 px-[var(--field-px)]"><input aria-label="a" /><ChevronDown /></div>']) === '', '欄位控件(子層沒有列零件)0 筆')
  expect(rowPad(SYNTHETIC_ANATOMY, ['  <div className="flex gap-3 px-[var(--field-px)]"><ItemContent label="a" /></div>']) === '', '設計規格層(量測矩陣)不收,同 (b)')

  // (e) 有分隔線的列與名單頭像(2026-12-22,產品實例:有分隔線的成員名單用了沒有分隔線的公式)
  const listRow = (rowClass, listClass = '', avatar = '<ItemAvatar mode="block" />') => rowPad(SYNTHETIC_DRIFT, [`  <ul className="flex flex-col ${listClass}">{people.map((p) => (`, `    <li key={p.id} className={cn('flex items-start gap-3 px-4', ${rowClass})}>${avatar}<ItemContent label="陳志明" description="北區業務" /></li>`, '  ))}</ul>'])
  expect(listRow('ROW_TEXT_PADDING.scanning.md', 'divide-y divide-divider') === '3:ROW_TEXT_PADDING', '有分隔線的列用沒有分隔線的公式應紅')
  expect(listRow('ROW_PADDING_BY_SIZE.md', 'divide-y divide-divider') === '3:ROW_PADDING_BY_SIZE', '選單列那一份公式同樣算')
  expect(listRow('ROW_TEXT_PADDING.scanning.md') === '', '同一段沒有分隔線 0 筆')
  expect(listRow("'py-[var(--layout-space-tight)]'", 'divide-y divide-divider') === '', '有分隔線用 --layout-space-tight 0 筆')
  expect(listRow("'border-b border-divider py-[var(--layout-space-tight)] last:border-b-0 last:pb-0'") === '', '分隔線由列自己畫也認得')
  expect(listRow("'py-[var(--layout-space-tight)]'") === '3:py-[var(--layout-space-tight)]', '沒有分隔線卻用 --layout-space-tight 應紅')
  expect(listRow("'md:py-(length:--layout-space-tight)'") === '3:py-(length:--layout-space-tight)', '圓括號裡的冒號不是變體的分隔:寫了型別的上下留白照樣應紅')
  expect(listRow("'py-(length:--layout-space-tight)'", 'divide-y divide-divider') === '', '有分隔線時,寫了型別的 --layout-space-tight 一樣 0 筆')
  expect(listRow('ROW_TEXT_PADDING.scanning.md', '', '<ItemAvatar src={p.src} />') === '3:ItemAvatar', '名單裡有說明的列,頭像沒寫 block 應紅')
  expect(listRow('ROW_TEXT_PADDING.scanning.md', '', '<ItemAvatar mode={mode} />') === '' && listRow('ROW_TEXT_PADDING.scanning.md', '', '<ItemAvatar {...p.avatar} />') === '', '寫法讀不出值的頭像不猜 0 筆')
  expect(rowPad(SYNTHETIC_DRIFT, ['  <ul>{people.map((p) => <li key={p.id} className="flex gap-2"><ItemAvatar /><ItemContent label="陳志明" /></li>)}</ul>']) === '' && rowPad(SYNTHETIC_DRIFT, ['  <div className="flex gap-2"><ItemAvatar /><ItemContent label="a" description="b" /></div>']) === '', '沒有說明的名單、不在名單裡的單一列 0 筆')

  // 14. (d) 寫死字級的其他寫法(2026-12-22):style 物件、text-[length:…]、[font-size:…]、Tailwind v4 的後綴 !、class 放在常數 / 物件常數裡;
  //     不誤擋:text-caption、leading-compact、text-[var(--x)]、讀 token 的 style、當資料寫的 'text-[10px]'(連同一個物件裡別格被拿去當 class 的)
  const fontForms = [
    "const small = 'text-[11px]'",
    "const note = { cls: 'text-caption', tiny: 'text-[9px]', shown: 'text-[10px]' }",
    "const SIZE = { sm: 'text-[12px]', md: 'text-body' } as const",
    "const label = { fontSize: 11 }",
    'export const Demo = ({ size }: { size: keyof typeof SIZE }) => (<div>',
    '  <span style={{ fontSize: 11 }}>a</span>',
    '  <span style={{ ...label, color: "red" }}>a</span>',
    '  <span className="text-[length:11px]">a</span>',
    '  <span className="[font-size:11px]">a</span>',
    '  <span className="text-[11px]!">a</span>',
    '  <span className={small}>a</span>',
    '  <span className={note.tiny}>a</span>',
    '  <span className={cn(SIZE[size], "flex")}>a</span>',
    '  <span className="text-caption leading-compact text-[var(--primary)]" style={{ fontSize: "var(--font-caption-size)" }}>{note.shown}</span>',
    '  <TkVal token="text-[10px]" value={note.shown} />',
    '</div>)',
    '',
  ].join('\n')
  const wantForms = ['1:text-[11px]', '2:text-[9px]', '3:text-[12px]', '4:style.fontSize:11', '6:style.fontSize:11', '8:text-[length:11px]', '9:[font-size:11px]', '10:text-[11px]'].map((k) => `unknown-typography@${k}`).join(' / ')
  const formKeys = (hits) => [...hits].filter((h) => h.rule === 'unknown-typography').sort((x, y) => x.line - y.line).map((h) => `${h.rule}@${h.line}:${h.token}`).join(' / ')
  for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_ANATOMY]) expect(formKeys(analyzeSource(rel, fontForms, instruments).hits) === wantForms, `(d) 其他寫法在 ${rel.split('/').pop()} 應恰好 ${wantForms},實得 ${formKeys(analyzeSource(rel, fontForms, instruments).hits)}`)
  expect(formKeys(helperTypography('packages/design-system/src/stories-helpers/anatomy/selftest-utils.tsx', fontForms, typography)) === wantForms, '(d) 其他寫法在 stories-helpers 應同樣那幾筆')

  // 15. (f) 頁面自己寫說明文字的樣式:同一份原始碼放三層與 tokens 說明頁,各自恰好那幾筆;正當寫法一律 0 筆
  const SYNTHETIC_TOKENS = 'packages/design-system/src/tokens/selftest/selftest.stories.tsx'
  const docSource = [
    "const Rule = createTutorialRule('h3')", // 1
    'export const Guide = () => (<UsageSection title="什麼時候用">', // 2
    '  <p>單一工作的完成程度用 ProgressBar。</p>', // 3
    '  <p className="text-body text-fg-secondary">固定高度的列。</p>', // 4
    '  <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>', // 5
    '  <ul className="list-disc pl-5"><li>按 Tab 進入</li></ul>', // 6
    '  <table><tbody /></table>', // 7
    '  <Rule title="對齊"><p className="text-caption text-fg-muted">↑ 說明</p></Rule>', // 8
    '  <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">小尺寸</div>', // 9
    '  <span className="text-footnote text-fg-muted">人員</span>', // 10
    '  <div className="text-body text-fg-secondary">整段說明</div>', // 11
    '</UsageSection>)',
    '',
  ].join('\n')
  const docKeys = (rel, src) => analyzeSource(rel, src, instruments).hits.filter((h) => h.rule === 'document-text').map((h) => `${h.line} ${h.note.replace(/^改用 /, '')}`).join(',')
  const everyLayer = '3 <DocText>,6 <TutorialList>,7 <DocTable>,8 <ExampleCaption>,9 <ExampleCaption>,10 <SpecLabel>'
  const wholePage = '3 <DocText>,4 <DocText>,5 <ExampleSection>,6 <TutorialList>,7 <DocTable>,8 <ExampleCaption>,9 <ExampleCaption>,10 <SpecLabel>,11 <DocText>'
  for (const [name, rel, want] of [
    ['展示頁', SYNTHETIC_DRIFT, everyLayer],
    ['設計原則頁', SYNTHETIC_PRINCIPLES, everyLayer.replace(',6', ',5 <ExampleSection>,6')],
    ['設計規格頁', SYNTHETIC_ANATOMY, wholePage],
    ['tokens 說明頁', SYNTHETIC_TOKENS, wholePage],
  ]) expect(docKeys(rel, docSource) === want, `(f) ${name}應恰好 ${want},實得 ${docKeys(rel, docSource)}`)
  const docClean = [
    'export const Clean = () => (<ExampleSection title="寄送狀態" description="切換後立即生效">',
    '  <DocText>用共用小工具寫的說明。</DocText>',
    '  <TutorialList><li>按 Tab 進入</li></TutorialList>',
    '  <DocTable><thead><tr><Th>屬性</Th></tr></thead><tbody><tr><Td mono>size</Td></tr></tbody></DocTable>',
    '  <Card><h3 className="text-h5">本月帳單</h3><p className="text-caption text-fg-muted">7 天內付款</p></Card>',
    '  <div className="rounded-md border border-border bg-surface"><p className="text-body">訂單已出貨</p><ul className="list-disc"><li>耳機</li></ul></div>',
    '  <p className="rounded-md bg-surface text-body">反白示範的一段文字</p>',
    '  <p className="text-body">已選取 50 筆。<Button variant="link" inline>全部選取</Button></p>',
    '  <p className="text-caption text-fg-muted" aria-live="polite">{log}</p>',
    '  <div><Rating value={0} /><span className="text-caption text-fg-muted">尚未評分</span></div>',
    '  <div className="truncate text-body text-fg-secondary">Q3 企業方案續約提案</div>',
    '</ExampleSection>)',
    '',
  ].join('\n')
  for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_ANATOMY, SYNTHETIC_TOKENS]) expect(docKeys(rel, docClean) === '', `(f) 正當寫法在 ${rel} 應 0 筆,實得 ${docKeys(rel, docClean)}`)
  // 好幾則有標題的區塊上下疊:距離由標題級數決定,這個盒子不自己寫(2026-12-22:20 個換完的設計規格頁外層還留著 gap-8,標題上方 32 不是 24)
  const stack = (open, close, second = '<ExampleSection title="尺寸一覽">x</ExampleSection>') => `export const Overview = () => (${open}<ExampleSection title="外觀">x</ExampleSection>${second}${close})\n`
  const stackCases = [
    ['gap-8 疊兩則 ExampleSection', stack('<div className="flex flex-col gap-8">', '</div>'), '1 <ExampleStack>'],
    ['space-y-10 疊「盒子裡第一個是小標」', stack('<div className="space-y-10">', '</div>', '<div><SectionTitle>Props</SectionTitle><DocTable /></div>'), '1 <ExampleStack>'],
    ['條件 / map 裡的標題也算', stack('<div className="flex flex-col gap-8">', '</div>', '{sizes.map((s) => <ExampleSection key={s} title={s}>x</ExampleSection>)}'), '1 <ExampleStack>'],
    ['ExampleStack', stack('<ExampleStack>', '</ExampleStack>'), ''],
    ['左右並排', stack('<div className="flex gap-8">', '</div>'), ''],
    ['一則標題底下疊兩塊範例', stack('<div className="flex flex-col gap-3">', '</div>', '<div><Button>儲存</Button></div>'), ''],
    ['後面那則的標題在卡片裡', stack('<div className="flex flex-col gap-3">', '</div>', '<div className="rounded-md border border-border"><SectionTitle>本月帳單</SectionTitle></div>'), ''],
  ]
  for (const [why, src, want] of stackCases) expect(docKeys(SYNTHETIC_ANATOMY, src) === want, `(f) ${why} 應「${want}」,實得「${docKeys(SYNTHETIC_ANATOMY, src)}」`)
  // 程式碼區塊與文件樣式的 class(2026-12-22:兩頁直接寫 <pre className="document-pre">、一頁直接寫 document-flow)
  const directCases = [
    ['裸的 <pre>', '<pre>{tree}</pre>', '1 <DocPre>'],
    ['<pre> 直接套文件樣式', '<pre className="document-pre">{tree}</pre>', '1 <DocPre>'],
    ['盒子直接套文件的排法', '<div className="document-flow min-w-0"><DocText>先選日期。</DocText></div>', '1 <ExampleSection>'],
    ['共用小工具', '<DocPre>{tree}</DocPre>', ''],
    ['元件裡自己的 <pre>', '<ScrollArea><pre className="text-body">{log}</pre></ScrollArea>', ''],
    ['名字裡有 document 的別的 class', '<div className="flex data-[document-open]:hidden">附件</div>', ''],
  ]
  for (const [why, jsx, want] of directCases) for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_ANATOMY]) {
    const got = docKeys(rel, `export const Overview = () => (<ExampleSection title="外觀">${jsx}</ExampleSection>)\n`)
    expect(got === want, `(f) ${why}(${rel})應「${want}」,實得「${got}」`)
  }
  // 說明與標籤的字色由文件樣式給(2026-12-22:SpecLabel 原本跟圖說同一個淡色,列名跟旁邊的 token 值深淺不一);更淡的只有圖說
  const inside = (jsx) => `export const Overview = () => (<ExampleSection title="外觀">${jsx}</ExampleSection>)\n`
  const FADED = (tag) => `1 <${tag}> 的字色由文件樣式給,拿掉這個字色;要更淡的一句附註用 <ExampleCaption>`
  const CAPTION = (lead) => `1 <ExampleCaption> 只說「這是什麼」;「${lead}…」是要讀者操作或比較的句子,寫進規則的 note 或 <ExampleSection> 的 description`
  const colorCases = [
    ['SpecLabel 另外配淡色', inside('<SpecLabel mono className="text-fg-muted">--fg-muted</SpecLabel>'), FADED('SpecLabel')],
    ['SpecLabel 裡面的字另外配淡色', inside('<SpecLabel><span>高度</span><span className="text-fg-muted">預設</span></SpecLabel>'), FADED('SpecLabel')],
    ['DocText 裡面的字配停用色', inside('<DocText>先存檔。<strong className="text-fg-disabled">再關閉</strong></DocText>'), FADED('DocText')],
    ['清單項配淡色', inside('<TutorialList><li className="text-fg-muted">按 Tab 進入</li></TutorialList>'), FADED('TutorialList')],
    ['標籤用自己的字色', inside('<SpecLabel mono>--fg-muted</SpecLabel>'), ''],
    ['面板標題用主要文字色', inside('<SpecLabel tone="foreground">目前規格</SpecLabel>'), ''],
    ['標籤裡的淡色圖示', inside('<SpecLabel><ChevronDown className="text-fg-muted" />展開</SpecLabel>'), ''],
    ['標籤裡的元件帶淡色字', inside('<SpecLabel><Tag><span className="text-fg-muted">草稿</span></Tag></SpecLabel>'), ''],
    ['當資料寫的 token 名', inside('<SpecLabel><TokenCell token="--fg-muted" display="text-fg-muted" /></SpecLabel>'), ''],
    ['圖說', inside('<ExampleCaption>寬度為示意</ExampleCaption>'), ''],
    ['圖說寫操作說明', inside('<ExampleCaption>點「基本資料」再回到「付款」。</ExampleCaption>'), CAPTION('點「基本資料」再')],
    ['箭頭之後才是操作說明', inside('<ExampleCaption>↑ 比較第二列的時間</ExampleCaption>'), CAPTION('比較第二列的時間')],
    ['條件式裡的操作說明', inside("<ExampleCaption>{on ? '拖曳右側邊線' : '只保留分隔線'}</ExampleCaption>"), CAPTION('拖曳右側邊線')],
    ['開頭是名詞的圖說', inside('<ExampleCaption>按鈕型連結多了左右內距</ExampleCaption>'), ''],
  ]
  for (const [why, src, want] of colorCases) for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_ANATOMY]) expect(docKeys(rel, src) === want, `(f) ${why}(${rel})應「${want}」,實得「${docKeys(rel, src)}」`)
  // 小工具的 className 自己寫樣式(2026-12-22:標籤加粗 64 處、上下距 11 處)
  const OWN = (tag) => `1 <${tag}> 的粗細、字體、字級、字色與上下距由文件樣式給:標籤要當小標寫 strong、token 名與值寫 mono,距離交給 <ExampleGroup> / <ExampleSection>;className 只放寬度、排版與區塊外框`
  const CELL = '1 <Td> 裡的字體與粗細由文件樣式給:色票加 token 名用 <TokenCell>、整格是 token 名或值寫 <Td mono>、一格裡只有幾個字用 <code> / <strong>'
  const ownCases = [
    ['標籤自己加粗', inside('<SpecLabel className="font-medium">預覽</SpecLabel>'), OWN('SpecLabel')],
    ['標籤自己換字體', inside('<SpecLabel className="w-8 font-mono">md</SpecLabel>'), OWN('SpecLabel')],
    ['標籤自己寫上方距離', inside('<SpecLabel mono className="mt-1">asChild</SpecLabel>'), OWN('SpecLabel')],
    ['標籤用 token 寫下方距離', inside('<SpecLabel as="p" className="mb-[var(--layout-space-tight)]">已套用篩選</SpecLabel>'), OWN('SpecLabel')],
    ['沒有框的標籤用內距當距離', inside('<SpecLabel className="pt-2">md</SpecLabel>'), OWN('SpecLabel')],
    ['標籤配錯誤色', inside('<SpecLabel className="text-error">刪除</SpecLabel>'), OWN('SpecLabel')],
    ['cn() 裡條件式加粗', inside("<SpecLabel className={cn('w-20', active && 'font-semibold')}>高度</SpecLabel>"), OWN('SpecLabel')],
    ['標籤裡的字自己加粗', inside('<SpecLabel><span className="font-medium">內距</span></SpecLabel>'), OWN('SpecLabel')],
    ['標籤用 style 寫粗細', inside('<SpecLabel style={{ fontWeight: 500 }}>高度</SpecLabel>'), OWN('SpecLabel')],
    ['表格的格子自己加粗', inside('<Td className="font-medium">高度</Td>'), CELL],
    ['格子裡的 token 名自己換字體', inside('<Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-muted" /><span className="font-mono">--fg-muted</span></span></Td>'), CELL],
    ['格子裡的字自己加粗', inside('<Td><span className="font-medium">隨密度縮放</span></Td>'), CELL],
    ['標籤裡隔著範例組的清單自己換字體', inside('<SpecLabel as="div"><ExampleGroup><ul className="flex flex-col"><li><span className="font-mono">gap-2</span></li></ul></ExampleGroup></SpecLabel>'), OWN('SpecLabel')],
    ['範例組自己寫上方距離', inside('<ExampleGroup className="mt-4"><Button>儲存</Button></ExampleGroup>'), OWN('ExampleGroup')],
    ['小標與 token 名用選項', inside('<SpecLabel strong mono>size</SpecLabel>'), ''],
    ['寬度、排版、對齊與換行', inside('<SpecLabel as="div" className="flex w-20 shrink-0 items-center gap-1 text-center text-nowrap ml-3">高度</SpecLabel>'), ''],
    ['結構圖的區塊自己有底色與內距', inside('<SpecLabel className="bg-muted px-2 py-1">頁首</SpecLabel>'), ''],
    ['圖例用區塊色', inside('<SpecLabel strong style={{ color: zone.text }}>內距</SpecLabel>'), ''],
    ['標籤裡的元件自己的字', inside('<SpecLabel><Tag><span className="font-medium">草稿</span></Tag></SpecLabel>'), ''],
    ['格子裡用共用寫法', inside('<Td mono>gap-2</Td><Td><TokenCell token="--fg-muted" /> + <code>8px</code>,<strong>不變</strong></Td>'), ''],
    ['格子裡的產品樣本', inside('<Td><span className="text-body-lg font-medium">本月訂單</span></Td>'), ''],
    ['句子裡的重點', inside('<DocText>先<strong>存檔</strong>再關閉</DocText>'), ''],
    ['範例組留給浮層的內距', inside('<ExampleGroup className="max-w-xs pb-[420px]"><DatePicker /></ExampleGroup>'), ''],
  ]
  for (const [why, src, want] of ownCases) for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_ANATOMY]) expect(docKeys(rel, src) === want, `(f) ${why}(${rel})應「${want}」,實得「${docKeys(rel, src)}」`)
  // 教學頁骨架底下沒寫 class 的段落與清單:掃「手寫字級」看不到,字級卻落回 14(2026-12-22)
  const tutorial = (jsx) => `const Rule = createTutorialRule('h3')\nexport const Guide = () => (<TutorialPage>${jsx}</TutorialPage>)\n`
  const bareCases = [
    ['使用指引裡裸的 <p>', tutorial('<UsageSection kind="when"><p>單一工作的完成程度用 ProgressBar。</p></UsageSection>'), '2 <DocText>'],
    ['裸的 <p> 裡裝著元件', tutorial('<UsageSection kind="when"><p>需要取消時加上<Button>取消</Button>。</p></UsageSection>'), '2 <DocText>'],
    ['頁根底下裸的 <p>', tutorial('<p>先選任務,再選元件。</p>'), '2 <DocText>'],
    ['裸的 <ul>', tutorial('<UsageSection kind="when"><ul><li>上傳檔案</li></ul></UsageSection>'), '2 <TutorialList>'],
    ['規則裡裸的 <ol>', tutorial('<Rule title="順序"><ol><li>上傳檔案</li></ol></Rule>'), '2 <TutorialList>'],
    ['共用小工具', tutorial('<UsageSection kind="when"><DocText>單一工作的完成程度用 ProgressBar。</DocText><TutorialList><li>上傳檔案</li></TutorialList></UsageSection>'), ''],
    ['對話框內文', tutorial('<Rule title="刪除"><Dialog><DialogBody><p>刪除後無法復原。</p><ul><li>12 個檔案</li></ul></DialogBody></Dialog></Rule>'), ''],
    ['有框的頁首說明', tutorial('<Rule title="頁首"><div className="border-b border-border bg-surface"><p>本季合併營收 4.82 億。</p><ol><li>北區</li></ol></div></Rule>'), ''],
    ['排成一列一列的範例清單', tutorial('<Rule title="載入中"><ul aria-label="載入中的項目" className="flex flex-col gap-2"><li>本月訂單</li></ul></Rule>'), ''],
  ]
  for (const [why, src, want] of bareCases) for (const rel of [SYNTHETIC_DRIFT, SYNTHETIC_PRINCIPLES, SYNTHETIC_TOKENS]) expect(docKeys(rel, src) === want, `(f) ${why}(${rel})應「${want}」,實得「${docKeys(rel, src)}」`)
  // 範例裡產品畫面自己的字:標了理由才放行,而且記進基準;別條規則不吃這個標記
  const marked = (comment, line = '<p className="text-body">合計 12,800 元</p>') => `export const Bill = () => (\n  <ExampleSection title="本月帳單">\n    ${comment}\n    ${line}\n  </ExampleSection>\n)\n`
  const productHits = (src) => { const { hits, stats } = analyzeSource(SYNTHETIC_ANATOMY, src, instruments); return `${hits.filter((h) => h.rule === 'document-text').length} 紅 / ${stats.productTextHits.length} 放行` }
  for (const [why, src, want] of [
    ['沒有標記', marked('{/* 帳單合計 */}'), '1 紅 / 0 放行'],
    ['標了理由', marked('{/* @story-product-text: 帳單畫面裡的合計金額 */}'), '0 紅 / 1 放行'],
    ['理由太短', marked('{/* @story-product-text: 合計 */}'), '1 紅 / 0 放行'],
    ['標記寫在字串裡', marked('{note("@story-product-text: 帳單畫面裡的合計金額")}'), '1 紅 / 0 放行'],
  ]) expect(productHits(src) === want, `(f) 產品畫面標記「${why}」應 ${want},實得 ${productHits(src)}`)
  const otherRule = analyzeSource(SYNTHETIC_ANATOMY, marked('{/* @story-product-text: 帳單畫面裡的合計金額 */}', '<p className="text-[11px]">合計</p>'), instruments).hits.map((h) => h.rule)
  expect(otherRule.join() === 'unknown-typography', `產品畫面標記只放行 (f),DS 沒有的字級照紅,實得 ${otherRule.join()}`)
  const markedHits = analyzeSource(SYNTHETIC_ANATOMY, marked('{/* @story-product-text: 帳單畫面裡的合計金額 */}'), instruments).stats.productTextHits
  const markedMap = new Map([[SYNTHETIC_ANATOMY, markedHits]])
  const productNew = compareWithBaseline(new Map(), buildBaseline(new Map()), new Map(), markedMap)
  expect(productNew.increases.length === 1 && productNew.increases[0].rule === PRODUCT_TEXT_KEY, `新增的產品畫面標記應紅(要隨基準檔送審),實得 ${JSON.stringify(productNew.increases.map((i) => i.rule))}`)
  const productBase = buildBaseline(new Map(), new Map(), markedMap)
  expect(validateBaseline(productBase).length === 0 && compareWithBaseline(new Map(), productBase, new Map(), markedMap).increases.length === 0 && productBase.totals[ESCAPE_KEY] === 0, '基準記了產品畫面標記 → 綠,而且不算在間距逃生口那一格')

  const productStack = 'export const Item = () => (<div><h1 className="text-h4">行動 App 改版</h1><p className="text-body">請補上差旅單據</p><p className="text-caption text-fg-muted">林怡君 · 財務部</p></div>)\n'
  expect(docKeys(SYNTHETIC_DRIFT, productStack) === '', `(f) 展示頁的產品內容(標題 + 內文 + 小字)應 0 筆,實得 ${docKeys(SYNTHETIC_DRIFT, productStack)}`)

  if (problems.length) {
    log('✗ story-layer-drift-invariant --selftest 失敗:')
    for (const p of problems) log(`  · ${p}`)
    return false
  }
  log('✓ story-layer-drift-invariant --selftest:')
  log(`  · 儀器:字級集合 ${typography.allowed.size} 個(標題級 ${typography.headingSizes.size})、Tailwind 預設字級 ${typography.tailwindScale.size} 個;分類器兩面(micro 放行 / macro 留下)`)
  log(`  · 原版 Rating(blob ${RATING_BEFORE_BLOB.slice(0, 8)}):(a) :78 / (b) :28 :35 :43 :61 :66 :77 / (c) :62 全紅,對基準比三條都是新增`)
  log(`  · 合成新檔四條各一筆:${SYNTHETIC_DRIFT_EXPECTED.join(' / ')}`)
  log('  · 乾淨合成檔 0 筆(含 chrome brand span、名稱 + 說明、截斷列標籤、批次操作鈕);不合法註記 4 筆全紅(同行逃生口照 hook 語意放行);整檔註記:檔頭合法放行、不合法仍紅、檔尾不算')
  log('  · (d) 2026-10-20 擴充兩面:text-fg-primary / border-border-muted、text-[11px]、leading-none、tracking-wider 在三層與 stories-helpers 都紅(2026-12-22 起含設計規格層);text-[var(--x)]、text-fg-muted、bg-primary/10、border-t、leading-compact、tracking-shortcut、以資料寫的 token="text-[10px]" 0 筆;be2f1324 tabs.principles 的 text-fg-primary 在 :62 :91 :92 :93 紅')
  log('  · 兩面對照:(a) 批次操作鈕 0 筆 / 加 type=submit、包 <form>、讀控件 value 各 1 筆;(c) 名稱 + 說明、span、truncate 0 筆 / 後接元件、<section> 開頭各 1 筆;test-only 0 筆 / 拿掉標記、被給人看的 story 共用 各 4 筆')
  log('  · 棘輪:變少綠、手改基準拒收(含替設計規格層記反例標記)、同檔多一筆只指出新的那行;空範圍 = 儀器失效;分層計數照檔名分')
  log('  · 範例用的私有檔兩面:同一段寫死的間距在 _x-demo.tsx 與展示層一樣紅;給讀者看的範例用到(含隔著 .ts 與共用小工具的)→ 收;只給 test-only 範例、只匯入型別、只給元件自己用 → 不收;檔不見 → 解析不到')
  log('  · 分層兩面:同一段漂移在設計原則層四條紅、在設計規格層紅 (a)(c)(d) 與 (f)(同一行的 <p> 是頁面自己寫的說明);對基準比各是 4 條新增')
  log('  · 設計規格層的 (b):上下疊的大距離(互動檢視、窄畫面疊起來的兩欄、cn() 分兩段寫、space-y / 上外距 / rowGap)→ 紅;並排、小距離、token → 0 筆')
  log('  · 反例標記:原則層合法 → 4 筆全放行;搬到展示層 / 規格層、理由太短、隔一行非註解 → 仍紅並說明;同一行 → 放行')
  log('  · 手改基準:指紋格式、替不在範圍的檔預留 → 拒收;數字一致的加額度 / 替新檔預留 → 對 base 實測紅;反例標記進棘輪(新增要送審、比 base 多列 review)')
  log('  · 偵測面兩面:inline style 間距 / rem 任意值 / 三位數刻度 / 名字不帶 class 的變數 / 任意值裡的中文 → 紅;token、0、非間距屬性、單字資料 → 0 筆')
  log('  · 標記只認註解:字串屬性裡的標記、「標記 + 程式碼」連帶下一行、沒理由的逃生口、JSX 文字裡的 // → 不算;多行註解最後一行在正上方 → 算')
  log('  · 反例標記真形狀:原則層手刻 label/value 列 py-1 沒標 1 筆 / 標了 0 筆 / 空理由 1 筆 / 搬到展示層 1 筆;逃生口正上方 0 筆 / 隔一行程式碼 1 筆 / 理由「短」1 筆')
  log('  · (c) 盲點:標題 div 後接 {children} / {props.children} 1 筆、只接 {note} 0 筆;反例標記綁的兩句出處原文任一句不見 → 儀器失效')
  log('  · 2026-10-06 偵測洞兩面:2xl: 前綴 / className 夾中文 / style as / 樣板字串 / token 夾字面值 / 常數與展開 / [gap:12px] / 跨行 div 標題 / Separator 同行別元素 → 紅;token、calc、0、分隔線自己的 class、名稱 + 說明 → 0 筆')
  log('  · 逃生口進棘輪:放行的字記帳(micro 行不算)、新增紅、基準記了綠、比 base 多只列 review;理由數 code point(3 個 emoji 不算 6 字)')
  log('  · base 候選:本機只認 origin/main(不退回本地 main / HEAD)、CI PR 先比 origin/<GITHUB_BASE_REF>、CI push 先比 HEAD^、--base= 只認指定的;任何環境都不跟 HEAD 自己比')
  log('  · (e) 列留白兩面:列裡有 ItemAvatar / ItemContent 又寫 py-2(含逃生口、cn() 裡的任意值、包在運算式裡的零件)→ 紅;ROW_TEXT_PADDING、面板內距、py-0、DS 元件卡片、設計規格層、原生 Avatar → 0 筆')
  log('  · (g) 真實情境兩面:名字說極端狀況 / 側欄兩種徽章 / 單獨或只跟著字的「+N」→ 紅;test-only、同一種徽章、前面有頭像或標籤 → 0 筆')
  log('  · (h) 示範外框兩面:p-4、虛線框 p-5、py-3 pr-3、cn() / 樣板字串 / 常數裡的內距 → 三層都紅;loose / tight、小標籤、結構圖、預覽台、有理由的標記、test-only → 0 筆')
  log('  · (e) 列左右兩面(BL-456):修前精簡列 / 載入列的 px-[var(--field-px)]、逃生口下的 pl-[var(--field-px)] → 紅;修後 px-[var(--layout-space-loose)]、選單的 var(--item-px,var(--field-px))、欄位控件、設計規格層 → 0 筆')
  log('  · (d) 寫死字級的其他寫法兩面:style fontSize(含展開的常數)、text-[length:11px]、[font-size:11px]、text-[11px]!、常數與物件常數 → 三層與 stories-helpers 各 8 筆;text-caption、leading-compact、text-[var(--x)]、讀 token 的 style、當資料寫的 text-[10px] → 0 筆')
  log('  · (f) 說明文字兩面:同一段在展示頁 6 筆、設計原則頁 7 筆、設計規格頁與 tokens 說明頁 9 筆,各點名該用的小工具;共用小工具、元件與有框畫面裡的字、裝著元件的句子、會朗讀的狀態字、截斷的列標籤、產品的標題 + 內文 + 小字 → 0 筆')
  log('  · (f) 教學頁骨架底下沒寫 class 的 <p> / <ul> / <ol> 兩面:使用指引、頁根、規則裡、裝著元件的句子 → 紅並點名小工具;共用小工具、對話框內文、有框的頁首說明、排成列的範例清單 → 0 筆')
  log('  · (f) 字色兩面:SpecLabel / DocText / TutorialList 自己或裡面的字配 text-fg-muted、text-fg-disabled → 紅;自己的字色、foreground、圖示、包在元件裡的字、token 名資料、圖說 → 0 筆')
  log('  · (f) 產品畫面標記:有理由放行並記進基準、沒理由 / 寫在字串裡 / 別條規則照紅、新增要隨基準檔送審')
  log(`  · 掃除前真檔(a89b6610):${LAYER_BEFORE_FIXTURES.map((fx) => `${fx.story.split('/').pop()} ${fx.expected.map((k) => k.slice(0, k.indexOf(':'))).join(' ')}`).join(';')} 全紅,對基準比都是新增`)
  log(`  · 重建後 Rating:(a)(c)(d) 0 筆;(b) ${spacing.length} 筆${spacing.length ? ` = ${RATING_STORY}:${spacing[0].line} gap-2,與 CreateProjectForm 表單底列逐字相同(待拍板)` : ''}`)
  return true
}

// ── base 對照(基準不得比 merge-base 寬)────────────────────────────────────────

function git(repo, args, input) {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', input, maxBuffer: 256 * 1024 * 1024 })
  return { ok: !r.error && r.status === 0, out: String(r.stdout ?? ''), err: String(r.stderr ?? r.error?.message ?? '') }
}

/**
 * 要拿來比的 base 候選(純函式,selftest 直接驗):`--base=<ref>` 明確指定 → 只認它;否則 PR 用 origin/<GITHUB_BASE_REF>、
 * CI 上的 push 用 HEAD^(合併進 main 的那一筆之前),後面再試 origin/main、main;**本機只認 origin/main**。
 * 本機原本依序退回 main → HEAD(2026-11-20 拿掉):從本機複本 clone 出來的工作區沒有 origin/main,於是退回 HEAD =
 * 拿已提交的基準跟它自己那一份比 ——「基準不得比 base 寬」永遠成立而且不出聲(M37:沒比到被讀成沒放寬);
 * 本地 main 分支也只是某個時間點的副本,不是 PR 會被比的那個 base。
 */
export function baseCandidates(argv, env) {
  const explicit = argv.find((a) => a.startsWith('--base='))?.slice('--base='.length)
  if (explicit) return [explicit]
  if (!env.CI) return ['origin/main']
  return [env.GITHUB_BASE_REF ? `origin/${env.GITHUB_BASE_REF}` : 'HEAD^', 'origin/main', 'main']
}

/**
 * 解析要拿來比的 base:候選見 baseCandidates;明確指定的打錯 = 儀器失效(不退回別的 ref)。
 * 找不到任何 base = 儀器失效,CI 與本機同一條(沒比到不是通過,M37)。
 */
export function resolveBase(repo, argv, env) {
  const explicit = argv.find((a) => a.startsWith('--base='))?.slice('--base='.length)
  const candidates = baseCandidates(argv, env)
  for (const ref of candidates) {
    const mb = git(repo, ['merge-base', 'HEAD', ref])
    if (mb.ok && mb.out.trim()) return { ref, mergeBase: mb.out.trim() }
    if (explicit) throw new InstrumentError(`--base=${explicit} 找不到共同祖先(git merge-base HEAD ${explicit} 失敗:${mb.err.trim().slice(0, 160)})`)
  }
  if (env.CI) throw new InstrumentError(`CI 找不到可比對的 base(試過 ${candidates.join(', ')})—— 沒比到不是通過`)
  throw new InstrumentError('本機找不到 origin/main —— 沒比到不是通過(不再退回本地 main / HEAD:跟自己比永遠綠)。'
    + '先 `git fetch origin +refs/heads/main:refs/remotes/origin/main`,或用 --base=<ref> 明確指定')
}

/** 某個 commit 那棵樹裡、範圍內的 story 與範例用的私有檔(路徑 + 原文);一次 git cat-file --batch 讀完。 */
export function treeAtCommit(repo, commit) {
  const ls = git(repo, ['ls-tree', '-r', '-z', '--name-only', commit, '--', 'packages/design-system/src'])
  if (!ls.ok) throw new InstrumentError(`讀不到 ${commit} 的檔案清單:${ls.err.trim().slice(0, 160)}`)
  const all = new Set(splitNulPaths(ls.out))
  const files = [...all].filter((f) => /\.stories\.tsx$/.test(f) || isPrivateFile(f) || /\/stories-helpers\/.*\.tsx?$/.test(f)).sort()
  const batch = spawnSync('git', ['cat-file', '--batch'], { cwd: repo, input: files.map((f) => `${commit}:${f}`).join('\n') + '\n', maxBuffer: 256 * 1024 * 1024 })
  if (batch.error || batch.status !== 0) throw new InstrumentError(`讀不到 ${commit} 的 story 原文(git cat-file --batch)`)
  const buf = batch.stdout
  const texts = new Map()
  let at = 0
  for (const f of files) {
    const nl = buf.indexOf(0x0a, at)
    const header = buf.subarray(at, nl).toString('utf8').split(' ')
    const size = Number(header[2])
    if (header[1] !== 'blob' || !Number.isInteger(size)) throw new InstrumentError(`${commit}:${f} 不是檔案(${header.join(' ')})`)
    texts.set(f, buf.subarray(nl + 1, nl + 1 + size).toString('utf8'))
    at = nl + 1 + size + 1
  }
  // 「base 已經有這支閘」跟著改名走(lib/git-path-at-rev.mjs):BL-315 把本檔從 scripts/ 搬進 scripts/gates/static/,用新路徑查合併基底
  // 會判成「本次變更引入它、沒有更早的基準可比」,基準不得比 base 寬那一道整個略過(M37:搬走了 ≠ 新增)。查不出來 = 儀器失效
  let hasGate
  try { hasGate = createGitPathReader({ root: repo }).pathAt(commit, SELF) !== null } catch (error) { throw new InstrumentError(`查 ${commit} 有沒有這支閘(${SELF})失敗:${error.message}`) }
  const read = (rel) => texts.get(rel)
  const scope = [...files.filter((f) => /\.stories\.tsx$/.test(f)), ...privateFilesOf({ files, has: (f) => all.has(f), read }).visible].sort()
  return { files: scope, read, hasGate }
}

// ── CLI ───────────────────────────────────────────────────────────────────────

const layerSummary = (stats) => Object.entries(stats.layers).map(([l, n]) => `${LAYERS[l].label} ${n}`).join(' / ')
const keyLabel = (key) => (key === COUNTER_KEY ? '設計原則層放行的反例標記(@story-counter-example)'
  : key === ESCAPE_KEY ? '被逃生口放行的寫死間距(@layout-space-magic-ok)'
    : key === PRODUCT_TEXT_KEY ? '標成產品畫面自己的字(@story-product-text)' : RULES[key].label)
const sumOf = (byFile) => [...byFile.values()].reduce((n, hs) => n + hs.length, 0)

/**
 * CLI 判定(exit 0 綠 / 1 紅 / 2 儀器失效)。抽成可注入 repo / argv / env 的函式,meta-test 才能在臨時 git repo 裡
 * 端到端跑過每一條接線(2026-10-06 審查:13 個突變只碰純函式,把「有新增就紅」那一行改成 if (false) 沒有任何檢查發現)。
 * @returns {number} exit code
 */
export function runCli({ repo = REPO, argv = [], env = process.env, out = console.log, err = console.error } = {}) {
  try {
    if (argv.includes('--selftest')) return selftest(out, repo) ? 0 : 1
    const instruments = loadInstruments(repo)
    const scope = listScope(repo)
    const { perFile, counterPerFile, escapePerFile, stats } = scanTree({ repo, instruments, files: scope })
    const { hidden: hiddenPrivate } = listPrivateFiles(repo)
    // 私有檔 0 個由 privateFilesOf 判,這裡只看範例三層
    const emptyLayers = Object.entries(stats.layers).filter(([l, n]) => n === 0 && l !== 'private').map(([l]) => LAYERS[l].label)
    if (stats.files === 0 || emptyLayers.length || stats.buttons === 0 || stats.classStrings === 0) {
      throw new InstrumentError(`掃到 ${stats.files} 個 story(${layerSummary(stats)})、${stats.buttons} 顆 Button、${stats.classStrings} 段 class 字串${emptyLayers.length ? `;${emptyLayers.join(' / ')} 0 檔` : ''} —— 沒量到不是通過(M37)`)
    }
    const helpers = listHelpers(repo)
    if (helpers.length === 0) throw new InstrumentError(`掃到 0 個範例共用小工具(${HELPER_GLOB})—— 沒量到不是通過(M37)`)
    const helperHits = helpers.flatMap((rel) => helperTypography(rel, readFileSync(join(repo, rel), 'utf8'), instruments.typography))
    const totals = totalsOf(perFile)
    const counterTotal = sumOf(counterPerFile)
    const productTotal = [...escapePerFile.values()].flat().filter((h) => h.rule === 'document-text').length
    const escapeTotal = sumOf(escapePerFile) - productTotal
    if (argv.includes('--list')) {
      for (const hits of perFile.values()) for (const h of hits) out(`${h.file}:${h.line}\t${h.rule}\t${h.token}`)
      for (const hits of counterPerFile.values()) for (const h of hits) out(`${h.file}:${h.line}\t${COUNTER_KEY}(放行 ${h.rule})\t${h.token}`)
      for (const hits of escapePerFile.values()) for (const h of hits) out(`${h.file}:${h.line}\t${h.rule === 'document-text' ? PRODUCT_TEXT_KEY : ESCAPE_KEY}(放行 ${h.rule})\t${h.token}`)
      for (const h of stats.rowPadding) out(`${h.file}:${h.line}\trow-padding\t${h.token}`)
      for (const h of stats.reality) out(`${h.file}:${h.line}\treality-${h.kind}\t${h.token}`)
      for (const h of stats.demoFrames) out(`${h.file}:${h.line}\tdemo-frame\t${h.token}`)
      for (const h of helperHits) out(`${h.file}:${h.line}\thelper-${h.rule}\t${h.token}`)
      out(`\n共 ${Object.entries(totals).map(([r, n]) => `${r} ${n}`).join(' / ')};放行的反例標記 ${counterTotal};逃生口放行 ${escapeTotal};產品畫面的字 ${productTotal}`)
      return 0
    }
    if (argv.includes('--write-baseline')) {
      writeFileSync(join(repo, BASELINE_PATH), `${JSON.stringify(buildBaseline(perFile, counterPerFile, escapePerFile), null, 2)}\n`)
      out(`已寫入 ${BASELINE_PATH}:${Object.entries(totals).map(([r, n]) => `${r} ${n}`).join(' / ')};反例標記 ${counterTotal};逃生口放行 ${escapeTotal};產品畫面的字 ${productTotal}`)
      return 0
    }
    const baseline = readBaseline(repo)
    if (!baseline) { err(`✗ 找不到 ${BASELINE_PATH}`); return 1 }
    const malformed = validateBaseline(baseline, { scope })
    if (malformed.length) {
      err(`✗ ${BASELINE_PATH} 格式不合(被手改過?):`)
      for (const m of malformed) err(`  · ${m}`)
      return 1
    }
    // 基準不得比 merge-base 寬:同一支儀器量 base 那棵樹,基準任一格高於 base 實測 = 手改加額度 / 替新檔預留 → 紅
    // resolveBase 找不到 base 一律丟 InstrumentError(本機也是),不會回空值
    const base = resolveBase(repo, argv, env)
    let baseLine
    const tree = treeAtCommit(repo, base.mergeBase)
    if (!tree.hasGate) baseLine = `base ${base.ref}(${base.mergeBase.slice(0, 8)})還沒有這支閘 —— 本次變更引入它,沒有更早的基準可比`
    else {
      const measured = scanTree({ repo, instruments, files: tree.files, read: tree.read })
      let baseRules
      try { baseRules = JSON.parse(git(repo, ['show', `${base.mergeBase}:${BASELINE_PATH}`]).out).rules } catch (error) { throw new InstrumentError(`讀不到 base ${base.ref}(${base.mergeBase.slice(0, 8)})的 ${BASELINE_PATH}:${error.message}`) }
      const audit = auditBaselineAgainstBase(baseline, measured, baseRules)
      baseLine = `基準對 base ${base.ref}(${base.mergeBase.slice(0, 8)},同一支儀器實測 ${measured.stats.files} 個檔)沒有放寬`
      for (const [rule, n] of audit.introduced) out(`\n⚠ ${RULES[rule].label}:base 還沒有這條規則 —— 本次變更引入它,以這次提交的 ${n} 筆當起點;合併後只准往下`)
      if (audit.review.length) {
        out(`\n⚠ ${audit.review.length} 格「被標記放行」的數字比 base 多(已隨基準檔更新;請審查這幾行是否真是本則要示範的 ❌ / 真是刻意固定的值):`)
        for (const r of audit.review) out(`  ${r.file}  ${keyLabel(r.key)}  base ${r.base} → 基準 ${r.committed}`)
      }
      if (audit.problems.length) {
        err(`\n✗ ${BASELINE_PATH} 比 base(${base.ref} ${base.mergeBase.slice(0, 8)})寬 —— 基準只准往下,不得替新增的漂移加額度:`)
        for (const pr of audit.problems) err(`  · ${pr.file}  ${keyLabel(pr.key)}:base 實測 ${pr.base} 筆,基準卻記 ${pr.committed} 筆`)
        return 1
      }
    }
    const { increases, decreases } = compareWithBaseline(perFile, baseline, counterPerFile, escapePerFile)
    out(`=== story 漂移棘輪 ===  掃了 ${stats.files} 個檔(${layerSummary(stats)};另有 ${hiddenPrivate.length} 個私有檔只給自動量測或元件自己用、不收)/ ${stats.buttons} 顆 Button / ${stats.classStrings} 段 class 字串(${stats.classWords} 個字)/ ${stats.styleSpacing} 個 inline style 間距;略過 ${stats.testOnlyRanges} 段 test-only;放行 ${stats.counterExamples} 處設計原則層反例、${stats.escapes} 個逃生口放行的字`)
    for (const rule of RULE_IDS) out(`  ${RULES[rule].label}:目前 ${totals[rule]} / 基準 ${baseline.totals[rule]}`)
    out(`  ${keyLabel(COUNTER_KEY)}:目前 ${counterTotal} / 基準 ${baseline.totals[COUNTER_KEY] ?? 0}`)
    out(`  ${keyLabel(ESCAPE_KEY)}:目前 ${escapeTotal} / 基準 ${baseline.totals[ESCAPE_KEY] ?? 0}`)
    out(`  ${keyLabel(PRODUCT_TEXT_KEY)}:目前 ${productTotal} / 基準 ${baseline.totals[PRODUCT_TEXT_KEY] ?? 0}`)
    out(`  ${baseLine}`)
    out(`  列留白(列裡有頭像 / 名字零件卻手寫上下留白、有分隔線的列用沒有分隔線的公式、左右借欄位的 --field-px、名單有說明的列頭像不是 block;不進基準、標記不放行):目前 ${stats.rowPadding.length}`)
    if (stats.rowPadding.length) {
      const vertical = stats.rowPadding.filter((h) => h.kind === 'vertical')
      const fieldPx = stats.rowPadding.filter((h) => h.kind === 'field-px')
      const divided = stats.rowPadding.filter((h) => h.kind === 'divided')
      const avatar = stats.rowPadding.filter((h) => h.kind === 'avatar')
      if (divided.length) {
        err(`\n✗ ${divided.length} 處有分隔線的列用了沒有分隔線那一條公式 —— 上下留白用 --layout-space-tight,最後一列下面不留(item-anatomy.spec.md「列的上下留白」):`)
        for (const h of divided) err(`  ${h.file}:${h.line}  ${h.token}\n    > ${h.text.slice(0, 140)}`)
      }
      if (avatar.length) {
        err(`\n✗ ${avatar.length} 處名單列有說明、頭像卻不是 <ItemAvatar mode="block">(item-anatomy.spec.md「Avatar 尺寸選擇」):`)
        for (const h of avatar) err(`  ${h.file}:${h.line}  ${h.token}\n    > ${h.text.slice(0, 140)}`)
      }
      if (vertical.length) {
        err(`\n✗ ${vertical.length} 處列留白寫死 —— 列的上下留白用 item-anatomy.tsx 的 ROW_TEXT_PADDING[快速找 | 閱讀][sm | md | lg](item-anatomy.spec.md「列的上下留白」;要別的值照同檔「可以調的地方」,不用 @layout-space-magic-ok):`)
        for (const h of vertical) err(`  ${h.file}:${h.line}  ${h.token}\n    > ${h.text.slice(0, 140)}`)
      }
      if (fieldPx.length) {
        err(`\n✗ ${fieldPx.length} 處列的左右借了欄位的 --field-px —— 列的左右照 item-anatomy.spec.md「可以調的地方」左右那一列:頁面列表 px-[var(--layout-space-loose)]、放在已有左右留白的容器裡 0、選單吃 --item-px;列尾與內容的距離跟著右內距(ItemSuffix 的 rowPaddingEnd / rowColumnGap,row-suffix.spec.md「列的右端後綴與內容的最小距離」):`)
        for (const h of fieldPx) err(`  ${h.file}:${h.line}  ${h.token}\n    > ${h.text.slice(0, 140)}`)
      }
      return 1
    }
    out(`  範例要是真實情境(名字說極端狀況、側欄混兩種徽章、「+N」單獨擺;不進基準、標記不放行):目前 ${stats.reality.length}`)
    if (stats.reality.length) {
      err(`\n✗ ${stats.reality.length} 處給讀者看的範例不是真實情境:`)
      for (const h of stats.reality) err(`  ${h.file}:${h.line}  ${h.token}\n    > ${h.text.slice(0, 140)}\n    ${REALITY_FIX[h.kind]}`)
      return 1
    }
    out(`  框住示範的外框寫死內距(不進基準;@layout-space-magic-ok 有理由才放行):目前 ${stats.demoFrames.length}`)
    if (stats.demoFrames.length) {
      err(`\n✗ ${stats.demoFrames.length} 處框住示範的外框寫死內距 —— 四邊用 p-[var(--layout-space-loose)],最上面是文字時上方用 pt-[var(--layout-space-tight)](layoutSpace.spec.md 總原則 ③ 第 1 條);不是外框(一列、色樣)就在正上方寫 @layout-space-magic-ok: 理由:`)
      for (const h of stats.demoFrames) err(`  ${h.file}:${h.line}  ${h.token}${h.note ? `(${h.note})` : ''}\n    > ${h.text.slice(0, 140)}`)
      return 1
    }
    out(`  範例共用小工具(stories-helpers,${helpers.length} 檔)的 (d):目前 ${helperHits.length}(不進基準)`)
    if (helperHits.length) {
      err(`\n✗ ${helperHits.length} 處範例共用小工具用了 DS 沒有的字級 / 行高 / 字距 / 顏色(一處寫死,用到它的每一頁都跟著錯):`)
      for (const h of helperHits) err(`    ${describeHit(h, instruments.typography)}`)
      return 1
    }
    if (increases.length) {
      err(`\n✗ ${increases.length} 處新增(該檔該格的數字高於基準;新檔基準 = 0;新增的反例標記 / 逃生口要隨基準檔一起送審):`)
      for (const inc of increases) {
        err(`\n  ${inc.file}  ${keyLabel(inc.rule)}  ${inc.before} → ${inc.after}${inc.newFile ? '(新檔)' : ''}${inc.hits.length > inc.after - inc.before ? '(以下含改寫過的舊行)' : ''}`)
        for (const h of inc.hits) {
          err(`    ${RELEASE_KEYS.has(inc.rule) ? `[被${inc.rule === COUNTER_KEY ? '反例標記' : inc.rule === PRODUCT_TEXT_KEY ? '產品畫面標記' : '逃生口'}放行] ${h.file}:${h.line} ${RULES[h.rule].label} ${h.token}\n      > ${h.text.slice(0, 140)}` : describeHit(h, instruments.typography)}`)
        }
      }
      return 1
    }
    if (decreases.length) {
      // CI 不准留鬆的基準(2026-10-06 審查「延遲誤紅」:減少漂移卻沒收緊基準的 PR 綠燈合併後,下一個無關 PR 的「基準不得比 base 寬」
      // 會紅、而且指名錯的 PR)。在 CI 裡數字變少 = 這個 PR 自己要跑 --write-baseline 收緊;本機只提示
      const ci = Boolean(env.CI)
      ;(ci ? err : out)(`\n${ci ? '✗' : '✓'} ${decreases.length} 處比基準少${ci ? ' —— 在這個 PR 裡本機跑 node scripts/gates/static/story-layer-drift-invariant.mjs --write-baseline 收緊基準再提交(CI 不准留鬆的基準:合併後下一個無關的 PR 會因「基準比 base 寬」誤紅)' : '(可在本機跑 --write-baseline 收緊;CI 裡數字變少而基準沒收緊會紅)'}:`)
      for (const d of decreases) (ci ? err : out)(`  ${d.file}  ${keyLabel(d.rule)}  ${d.before} → ${d.after}`)
      if (ci) return 1
    }
    out('\n✓ 沒有新增漂移')
    return 0
  } catch (error) {
    if (error instanceof InstrumentError) { err(`✗ INSTRUMENT-FAIL:${error.message}`); return 2 }
    throw error
  }
}

// 進入點比對用真實路徑:經過 symlink 的路徑(macOS 的 /var → /private/var、tmpdir 裡的 repo)直接比字串會不相等,
// 閘就一行都不跑、exit 0 —— 2026-10-06 meta-test 在臨時 repo 真的跑 `node 閘` 時抓到的(乾淨的那一次綠燈其實什麼都沒量)
const isEntryPoint = () => {
  if (!process.argv[1]) return false
  try { return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
}
if (isEntryPoint()) process.exitCode = runCli({ argv: process.argv.slice(2) })
