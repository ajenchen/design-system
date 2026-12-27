<!-- @benchmark-cited: token 分類、產品能不能改 token —— 各家原文與版本固定網址只住正文「世界級對照」節,這裡不列名 -->

# Token System 設計原則(SSOT,跨所有 token family)

> **所有 token 家族共用的規則**住這裡(三類 / 三題 / 三條規則):要不要開名字、歸哪一類、住哪裡、叫什麼、誰可以讀。各家族規格(color / typography / uiSize 等)與元件規格只講自己那幾顆值是多少、為什麼。
> **分類資料不住這裡**:每個名字的類別、主人、住處、規格、誰可以讀,唯一一份是給機器讀的 [`token-registry.json`](./token-registry.json),由 `scripts/gates/static/token-creation-invariant.mjs`(CI 必跑)拿它驗每一次改動。任何文件都不再列「哪顆是哪一類」的表 —— 兩張表各寫各的,一定會互相矛盾。

## 一句話原則

**每個值只問一件事:「要改它,該問誰?」**

- 拿掉某一個元件,這個值就沒有意義 → 它是**那個元件的值**,該問那個元件。
- 拿掉任何一個元件,它都還有意義 → 它是**共用刻度**,該問整個系統。
- 問到誰,就住在誰那裡、名字開頭帶誰的名、由誰的規格說明。

顏色多一層**原料**:色票本身不直接用,只給有用途名字的顏色引用。

---

## 三類

| 類別 | 怎麼認 | 住哪 | 要改它問誰 |
|---|---|---|---|
| **原料**(`raw`) | 它上面有一層「有用途的名字」包著它,元件通常透過那一層取值。目前只有顏色有這一層:色票 `--color-blue-7` 被語意色 `--primary` 之類包著 | `color/primitives.css` | 顏色規格 |
| **共用刻度**(`shared`) | 拿掉任何一個元件它都還有意義。例:`--primary`、`--layout-space-loose`、`--field-height-md`、`--radius-md`、`--chrome-header-height` | `tokens/<類別>/` | 那一組刻度的規格 |
| **元件的值**(`component`) | 拿掉某一個元件它就沒有意義。例:`--sidebar-width`、`--tab-height-md`、`--tag-height-sm` | 那個元件資料夾裡的樣式檔 | 那個元件的規格 |

每個名字只落在一類。分類表另有 `ignore` 一類,收第三方或 Tailwind 自己的變數(`--radix-*`、`--tw-*`)。元件內變數不是 token,不屬任何一類、不登記 —— 判準見「命名」。

**搬家與收回的紀錄**(住處以分類表 `home` 為準):`uiSize/uiSize.css` 只剩共用刻度;側欄剩 `--sidebar-width`、`--sidebar-width-icon` 兩顆(`../components/Sidebar/sidebar.spec.md`「尺寸規範」)。各批搬家與更正前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」。

---

## 判斷流程(新增或檢查一個值時,照順序問三題)

**第 0 題:它需不需要一個全系統看得到的名字?**(每一個新值都要問,不分類別)

只有三種情況需要:

- (a) 兩個以上的**元件**必須用同一個值、而且要一起變。要寫得出「第二個讀者是誰」,或「它屬於哪一組既有刻度」;寫不出來就還不是共用(分類表該列的 `secondReader` / `scale`,閘 C2 強制)。
- (b) 它會跟著密度或明暗主題切換。
- (c) 主人元件自己的程式以外,有人要讀它(設計系統裡的其他元件,或產品),或設計系統裡別的元件要寫它(例:`--item-prefix-slot`、`--tag-max-inline-size`)。產品不寫任何 token(「誰可以讀」)。【AI 推導 2026-11-16】

三個都不是 → **不開 token**,寫成元件自己檔案裡的值,不是常識值就加一行註解寫為什麼;同一個元件裡多處要同步,用元件自己的常數。

```tsx
// hardcode 24px:Tooltip arrow geometry,只此一處 consumer + 跟 Radix arrow lib 物理綁定
<TooltipArrow width={24} />
```

- (a) 成立、但每個讀者都在 JS 裡用、沒有任何 CSS 讀者時,那個全系統看得到的名字是 `src/lib/` 裡一個 TS 常數,不另開 CSS custom property(開了 = CSS 與 JS 兩個住所;先例 `uiSize/uiSize.css` AgentPanel 面板寬段、`../components/Sidebar/sidebar.spec.md`「最小寬收回 AppShell 常數」;例 `../lib/content-block-width.ts`)【AI 推導 2026-12-19,BL-724】。
- 只有展示頁用到的值放 `stories-helpers/`,不開 token(例:工具列搜尋框下限 160px 在 `stories-helpers/scene/data-toolbar.tsx`)。
- **禁止以「省工」「之後再開」「先寫死試試」為由拒絕開 token**;反過來也**禁止『之後可能有人用』就先開**。後面這一句只管開新名字:已經開放給產品讀的名字不拿它當刪除理由(在這裡看不到讀者 ≠ 沒有讀者;所有對外的東西同一條,見 `../../ds-canonical/references/props-naming.md`「看不到誰在用不能當多餘的理由」),退場走 `orphan-tokens.spec.md`「退場流程」【AI 推導 2026-11-15】。

**第 1 題:它上面有沒有一層有用途的名字包著它、元件通常透過那層取值?** → 有:**原料**。

**第 2 題:要改它,該問誰?** → 拿掉某一個元件它就沒意義:**元件的值**(主人 = 那個元件);否則:**共用刻度**。

讓答案唯一的兩個補充規定:

- **以「一組」為單位判,不逐顆判。** 「一組」只指同一用途、彼此只差級距或狀態的一串名字(`sm` / `md` / `lg`、`100` / `200`、`hover` / `active` / `subtle` / `text`)。一組裡某一顆目前只有一個元件在用(例:`--radius-sm` 只有圖表在用),仍然是那組刻度的一員。名字開頭相同、用途卻只屬於某一個元件的,不算組員,照第 0 題自己判(例:AgentPanel「思考中」文字微光的時長,開頭跟動畫時長一樣,仍收回 AgentPanel)。【AI 推導 2026-11-15:「一組」採窄讀法,user 沒有回覆這一題】
- **「現在有幾個元件在讀」不決定它是誰的。** 讀者數只用在第 0 題,不用在第 2 題:讀者數會隨程式變,「要改它該問誰」不會。例:`--chrome-header-height` 執行期只有標頭元件在讀,但它是側欄頂部、全域頂部列、產品頁首共用的高度(`uiSize/uiSize.spec.md`「Chrome Header Height」)→ 共用刻度。

---

## 三條規則

1. **主人決定三件事:住處、名字開頭、說明它的規格。**
   預設值和每一段切換(寬鬆密度的覆寫、鎖回標準密度的回復、深色主題)都在同一個檔(閘 C3、C5)。原料、共用刻度住 `tokens/<類別>/`,元件的值住主人資料夾。不在主人那裡的只有三種,其他一律是待修的缺口【AI 推導 2026-11-16】:
   - 陰影:主人是 elevation,住 `color/primitives.css`(理由見「擺放」)。
   - 執行期才由別的元件寫值、沒有預設宣告的元件的值:住處 = 寫它的檔(例:`--tag-max-inline-size`)。
   - 搬家中的元件的值:暫時寄住在別的檔,分類表 `target` 已指向主人資料夾,搬完改 `home`。
2. **同一個值只有一個住處。**
   程式需要數字版本時可以多一份對照常數;同一個檔裡結構上拆不掉的兩份 CSS 宣告也算一種(例:`--color-white` 在 `:root` 與 `@theme inline` 各一份)。兩種都由 `scripts/tools/token-twin-invariant.mjs` 鎖住相等,登記清單只住該閘;對照常數只能用在不隨密度、明暗主題切換的值。
   讀的地方各自寫後備值(`var(--x, 預設)`)也是一份副本:同一顆在兩個以上的檔寫後備值,閘 C3 紅(既有的副本列在分類表 `known.fallbackCopies`,只能變短)。【AI 推導 2026-11-16:這兩小段把閘在擋的條件寫成文字】
3. **分類表只有一份,給機器讀;其他文件只指過去。**
   「誰可以讀」是分類表的一欄,不是另一套規則。新名字先登記才放行(閘 C1、C2)。

---

## 誰可以讀(分類表 `product` / `dsReaders` 兩欄的預設值)

**產品不寫任何 token**;下表只管「讀」。

| 類別 | 設計系統自己的元件 | 產品 |
|---|---|---|
| 原料 | 只有語意色引用;個別元件要直接讀,必須在該列 `dsReaders` 點名(現有:標籤、頭像、月曆的分類色,`color/color.spec.md`「Primitive 色票與 Tag / Avatar 的消費」) | 不讀 |
| 共用刻度 | 都可以讀 | 可以讀來對齊;分類表可以逐列收緊成不讀(現有:欄位框寬 `--field-border-width`、框內字線 `--field-bleed`、相連兩格共用的那條線 `--border-seam` / `--border-hover-seam` / `--border-seam-off` / `--border-seam-corner`)。動畫的時長與曲線可以讀,而且產品自己做的動效要用它們(`motion/motion.spec.md`「產品怎麼寫動效」) |
| 元件的值 | 可以讀來跟主人對齊 | 不讀;**主人的規格點名**才可以讀 |

- **產品不寫任何 token**(主題甲;分類表 `product` 因此只有 `no` / `read` 兩個值)。user 2026-11-11 對決策頁 r9 的回覆(逐字):「循環:兩態　唯讀:A　說明頁:甲　尺寸:甲　對話框寬:訂檔位　浮層密度:跟按鈕　主題:甲」。「主題:甲」選的選項原文(AI 擬、user 選,逐字):「甲 刻意不開，寫清楚 —— 原則改成「產品不能覆寫；要新品牌色，由 DS 新增一份主題」。現在只有一個品牌，真的有第二個時再開。誰:Polaris(明文不准覆寫)、React Spectrum」([Polaris 原文](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/tools/stylelint-polaris/rules/conventions-selector-disallowed-list.mdx#L17)、[React Spectrum 原文](https://github.com/adobe/react-spectrum/blob/360e35170568dfc99a2baaa78e6b7bdd36458d91/packages/dev/docs/pages/react-spectrum/styling.mdx#L234-L242))。【AI 推導 2026-11-16】怎麼讀這一句:
  - 甲原文沒有限定範圍,讀成「任何 token」(元件的值、共用刻度、語意色都算)。
  - 原文的「一份主題」指另一個品牌的一組配色,不是現在說的主題(亮 / 暗,`color/color.spec.md`「用詞」)。要換品牌色(`--brand`)、互動色(`--primary`),由設計系統新增一組值;涵蓋哪些名字、怎麼掛上去,等真的有第二個品牌時再定。
  - 只管產品。設計系統裡的元件之間照樣可以寫(第 0 題 (c),例:`Command` 的 `gutter` 寫 `--item-px`)。
- **產品要「設定」元件的值,走元件參數,不覆寫 token**(user 2026-11-10 拍板 token 第 4 題「4甲」)。理由(AI 寫的,不是 user 原話):參數有型別、寫錯會報錯,覆寫變數寫錯沒有任何提示;參數名是對外合約,元件內部改版不會讓它靜默失效([React Spectrum](https://github.com/adobe/react-spectrum/blob/360e35170568dfc99a2baaa78e6b7bdd36458d91/packages/dev/docs/pages/react-spectrum/styling.mdx#L239-L241) 也用這個理由)。參數收的數字一律是 px(`../../ds-canonical/references/props-naming.md`「尺寸參數」規則 2)。
  - 例,側欄寬:放在 AppShell 裡用 Sidebar 的 `widthRange`(`initial` = 產品要的預設寬);`defaultWidth` 是產品存下來的使用者寬度紀錄,不是預設寬;`--sidebar-width` 只是產品沒設時的預設。單獨使用的 Sidebar 沒有寬度參數,寬度就是 `--sidebar-width`。
- **產品要「對齊」**(自己排的東西要跟 DS 一樣高、一樣內距):讀共用刻度(user 2026-11-10 拍板 token 第 5 題「5甲」:共用尺寸 12 顆 —— 輸入框高度 4、上下內距 3、左右內距 1、堆疊間距 1、樹狀縮排 3 —— 開放讀、不開放覆寫;標頭高照 `uiSize/uiSize.spec.md`「Chrome Header Height」可讀),或讀主人規格點名可讀的元件的值(目前只有表格列高 3 顆與儲存格左右內距,`components/DataTable/data-table.spec.md`「Inline create row」)。要輸入框還是用元件,不拿 token 自己刻。展示頁:Storybook `Design System/Tokens/UiSize`「總覽」。
- **主人規格怎麼點名**:寫一句以「主人規格點名・產品可讀」開頭、到句號為止,句中寫完整名字。點名與分類表的 `product` 要兩邊一致,閘 C7 兩個方向都比。
- 產品端違規由閘 C7 擋(本 repo `apps/`);設計系統以外的產品 repo 看不到,登記在分類表 `known.productExternal`。

---

## 產品可以改到 DS 元件的哪裡(2026-12-22)

給產品用。上一段「產品要『設定』元件的值,走元件參數」講的是值,這一段講選擇器與 class 能選到哪個元素。
**自己的東西自由改;DS 畫在元件裡面的東西,寫一句理由才放行**(user 2026-12-22 對這一題逐字回「照你建議」,BL-844;選的選項原文,AI 擬:「寫一句理由才放行。一樣能改，只多一行；升級時照著理由逐條檢查。」)。「自己的東西自由」的範圍依 user 同一天對疊放那一題的原話「消費者要有足夠的客製化空間」。
【AI 推導 2026-12-22】下表怎麼分「自己的」與「DS 畫的」、怎樣才算一句理由,是照這兩句推的。

| 你要改的 | 怎麼寫 |
|---|---|
| 自己寫的元素、放進元件裡的內容(含傳進去的圖示) | 自由。class 掛在自己的元素上 |
| 元件最外層:外距、位置、在版面裡怎麼排、寬 | 元件的 `className`,自由。只有一種例外:元件自己有寬度參數(例:Button 的 `width`),寬用參數 |
| 元件的顏色、大小、形狀 | 元件的參數。先查該元件的 spec |
| 看狀態換樣子:開著、選到、深色、裡面有某個東西 | 自由。`group-data-[state=open]:…`、`[data-theme='dark'] .my-card`、`[&:has([data-state=open])]:…` 都只是條件,改到的還是自己的元素 |
| DS 畫在元件**裡面**的元素 | DS 沒有參數、又真的需要,在那一行或上一行寫 `@ds-inside-allow: 要把<哪裡>改成<什麼>,DS 沒有這個參數`,檢查就放行;沒寫就擋 |

**對外保證的掛點**:DS 元件裡面的 `data-*`、`role`、標籤名,目前一個都不保證 —— 它們是 DS 自己用的,下一版可能改名、換層、拿掉。要開放哪一個,就加進這一段。

```css
/* 自由:自己的外框 */
.orders { border: 1px solid var(--border); }

/* 要寫理由:表頭那一格是 DataTable 畫的 */
/* @ds-inside-allow: 欄位多時要分兩段看,表頭要有底色;DataTable 沒有表頭底色的參數 */
.orders [role='columnheader'] { background: var(--surface-raised); }
```

```tsx
// 要寫理由:Avatar 裡那個 div 是 DS 畫的
// @ds-inside-allow: 群組拼貼頭像要直角;Avatar 的 shape 沒有這一種
<Avatar size="fill" src={src} alt={name} className="[&>div]:!rounded-none" />
```

- **怎樣才算一句理由**:看得出改哪裡、改成什麼。空白、把上面那句照抄沒填、只寫「暫時」「設計需要」「TODO」或重複的字,都不算(去掉這類套話後至少要剩 6 個不同的字,英文一個詞算 3 個)。每一處寫自己的那一句,同一份檔不要重複貼同一句:豁免很多的產品,重複的會被豁免額度那支檢查擋下(`check_escape_marker_abuse.sh`)。
- **寫理由換到什麼**:升級時搜 `@ds-inside-allow` 就是要逐處看的清單;同一個理由出現多次,就是 DS 該補的參數。
- **檢查怎麼判**(寫入當下與 `governance:check` 都擋,`.css`、`.tsx`、`.ts` 都判):只看選擇器最後選到的那個元素。(a) 它靠 `data-*` 或 `role` 選,而且已安裝的 DS 會寫這個屬性、你的程式沒有;或 (b) class 掛在 DS 元件上,用標籤名往下選,而你沒有放任何元素進去。兩種之外都放行。
- **檢查看不出來的**(結束前的畫面稽核照看):你的程式也寫了同一個屬性;從外面用標籤名選(`.card td`);元件裡放了你自己的元素,又用標籤名選;執行時用程式改樣式。
- **別家怎麼做**(2026-12-22 開網頁核對):Primer 同一套 —— 產品程式用了元件的 `data-component` 選擇器就提示,「Consumers must **explicitly override** the rule on a per-usage basis」,理由寫在那一行([ADR-023](https://github.com/primer/react/blob/main/contributor-docs/adrs/adr-023-stable-selectors-api.md));它保證屬性存在,不保證旁邊的結構。Atlassian 更嚴,往下選一律不行(「Blocks nested selectors in style declarations.」,[no-nested-selectors](https://atlassian.design/components/eslint-plugin-ui-styling-standard/no-nested-selectors/usage))。MUI 更寬,公開每個零件的 class 給人選(「you can use the class name provided by Material UI」,[How to customize](https://mui.com/material-ui/customization/how-to-customize/))。

---

## 擺放

- **原料、共用刻度**:`tokens/<類別>/`。陰影(`--elevation-*`)住 `color/primitives.css`:它跟顏色共用同一段 `[data-theme="dark"]` 切換,拆出去就有兩處主題觸發點,容易改了一處壞另一處。只有「陰影需要獨立的明暗切換」時才拆(例:高對比模式不變色但加重陰影),目前不成立。Atlassian 也把陰影與顏色放同一份主題檔([來源](https://unpkg.com/@atlaskit/tokens@20.9.0/dist/es2019/artifacts/themes/atlassian-light.js)),Polaris 兩者同住 `themes/base/`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/shadow.ts#L41))。
- **元件的值**:主人元件資料夾的樣式檔,預設、覆寫、回復三段一起放。執行期才由別的元件寫值的(例:`--tag-max-inline-size`,由裝 Tag 的那一列量出可用寬後寫入),分類表 `home` 列出每一個寫它的檔(閘 C3 兩個方向都驗),說明仍住主人規格(`../components/Tag/tag.spec.md`「尺寸」)。【AI 推導 2026-11-16】
- **用 `var()` 由別的 token 組出來、輸入會隨密度變的值**:公式只寫一份,宣告在 `:root` 與每個換密度的元素上(`uiSize/uiSize.css`「衍生值」段),不只寫在 `:root` —— 否則區塊換密度時它沿用整頁的值。主人在自己根元素上重算的也算數(`--table-cell-py` 在 DataTable 根元素的 `data-table-size` 上重算)。涵蓋哪些值住 `density/density.spec.md`「局部覆蓋」;閘 `scripts/tests/test-density-subtree-token-parity.mjs`。
- **給 Tailwind class 用的轉接名**(例:`h-table-row-md` 背後的 `--spacing-table-row-md: var(--table-row-md)`)跟著本尊走,本身不登記,只檢查它指向的本尊有登記(閘 C1)。哪些值開轉接名【AI 推導 2026-11-15:照「誰可以讀」推出,user 沒有逐字決定過】:
  - 只為**產品可讀**的值開,而且**整組開**,不挑單顆(例:`h-field-*`、`h-tree-indent-*`、`h-table-row-*`)。
  - `product: no` 的值**不開**轉接名:轉接名會隨對外彙總檔發給產品,產品照樣產得出那個 class,等於把不開放的值開成對外寫法。
  - **產品可讀的值與它的轉接名,AI 不得只憑「看不到讀者」就刪**:它們是對外合約,退場由 user 決定,走 `orphan-tokens.spec.md`「退場流程」;閘 C10 擋悄悄消失。
  - **新增**對外 class 名(例:替 `--layout-space-*` 開 `p-layout-space-loose`)是對外 API 命名,要 user 決定,而且先過命名三重檢驗。
- 新的元件樣式檔一定要進對外彙總檔 `styles/tokens.css`(`node scripts/gates/static/gen-figma-make-artifacts.mjs` 自動掃;被元件程式匯入的不收)或被元件程式匯入,否則安裝套件的產品拿不到值、版面跑掉(閘 C6)。彙總檔不手改:CI 跑產生器的 `--check`,不等於產生器輸出就紅。

---

## 命名

- **名字開頭對到哪個主人,以分類表為準,不靠字面猜**(例:`--field-` 是共用刻度;`--table-row-` 的主人是表格;`--tab-` 的主人是分頁)。同開頭、不同主人的(`--chrome-header-height` 共用刻度、`--chrome-header-avatar-size` 標頭樣式自己的值)各寫完整名字一列,不再新增這種情況。
- **原料**(都是現有寫法):`--color-<色名>-<階>[-opaque]`、`--color-black`、`--color-white`、`--black-a<透明度>`、`--white-a<透明度>`、`--_<私有中介值>`。
- **共用刻度**:`--<用途或刻度名>-<屬性>[-<級距>]`。語意色不帶 `--color-` 前綴(`--primary-hover`),必須指向原料色,不直接寫色值(跳層 = 改值要動兩處);新增語意色相走 `color/color.spec.md`「新增語意色相的標準流程」。底色深度一組(`--canvas` / `--surface*` / `--overlay` / `--tooltip`)與互動狀態成對一組(`--bg-<state>` 配 `--fg-<state>`)是兩個家族,即使值相同也不合併(同 Polaris `color-bg` 與 `color-bg-surface-disabled`,[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/color.ts#L258-L286))。
- **元件的值**:`--<主人的開頭>-<屬性>[-<級距>]`,規格住主人資料夾(`components/<主人>/` 或 `patterns/<主人>/`);閘 C2 對新名字查這兩件事。
  - **主人的開頭** = 分類表裡這個主人已經在用的第一段(DataTable 是 `--table-`、Tabs 是 `--tab-`)。
  - 主人在分類表還沒有任何一列 → 主人名字的 kebab 寫法(`ProgressBar` → `--progress-bar-`)。它是唯一不用人判斷、機器算得出來的寫法;真要用別的開頭,改本條與閘,不在分類表開例外【AI 推導 2026-11-16】。
  - 第一段跟別的主人或共用刻度撞(例:`Field` → `--field-`),閘不查,靠審查。
- **元件內變數**不是 token、不登記:只在主人自己的元素上設值(inline style 或主人自己的 class;不在 `:root` / 密度 / 主題 / `@theme` 段宣告)、只有主人自己讀。名字照樣用主人開頭(例:Sidebar 的 `--sidebar-rail-icon-slot`);合約寫在 pattern 規格、由列的基礎元件注入的,用那個 pattern 的開頭(例:`--item-icon-size`,`../patterns/element-anatomy/item-anatomy.spec.md`)。閘的判準相同(`token-creation-invariant.mjs` 檔頭 C1、C9 第一段),但不查元件內變數的名字。
- **級距字尾**統一 `xs / sm / md / lg`;同一刻度已有自己的級名就沿用(版面間距 `tight / loose / bottom`、字級 `h1`–`h6` / `body` / `caption` / `footnote`、陰影 `100 / 200`)。**禁**自創 `tiny` / `small` / `regular` / `large`。
- **Tailwind 轉接不改名**:提供 class 的 token 必經 `@theme inline` 或 `@utility`,class 名沿用 token 的用途名,可省掉與 class 前綴重複的屬性字(height、size)。**禁**在轉接裡改名(`--font-body-size` 不可橋成 `text-paragraph`)或改值(`--spacing-field-md: 32px`),必用 `var()` 指回本尊;轉接名不是第二顆 token,改值一律改本尊:

```css
@theme inline {
  --spacing-field-md: var(--field-height-md);   /* h-field-md */
  --color-primary:    var(--primary);            /* bg-primary */
}
```

- 新名字過三重檢驗:對齊既有用語、≥ 2 家世界級慣用、跨元件不衝突(`packages/design-system/ds-canonical/references/naming-conventions.md`)。

---

## 新增 / 搬家 / 退場時要做的事

1. **分類表**:新名字加一列完整名字(`why` 必填;共用刻度寫 `scale` 或 `secondReader`);搬家改 `home`;退場刪那一列。設計系統自己不讀、仍要保留的(例:產品層預留的 `--brand`),該列 `retain` 寫保留類別(類別只住 `orphan-tokens.spec.md`)。**產品可讀**的名字與它的 Tailwind 轉接名退場,另照 `orphan-tokens.spec.md`「退場流程」(一)。
2. **規格**:主人的規格寫這顆值是多少、為什麼(新名字必須完整出現在該列 `spec` 那份規格,閘 C4)。
3. **樣式檔**:預設與切換段同檔;新的元件樣式檔跑 `node scripts/gates/static/gen-figma-make-artifacts.mjs` 進彙總檔。
4. **Tailwind 轉接**:要 class 就補 `@theme inline` / `@utility`(「擺放」的條件)。
5. **使用處**:改名或退場時全庫搜一次、一次改完。
6. **展示頁**:產品可讀的共用刻度要有展示頁(色票 / 字級 / 間距 / 尺寸對照)。
7. **跑閘**:`node scripts/gates/static/token-creation-invariant.mjs`;有程式對照常數的再跑 `npm run test:token-twin`。

**禁**留「下個 session 補展示頁」「之後再搜使用處」。

---

## 機器擋得住什麼、擋不住什麼

擋得住的清單住閘 `scripts/gates/static/token-creation-invariant.mjs` 檔頭(C1–C11),這裡不重述。已知的舊缺漏列在分類表 `known.*`,**只能變短**。「區塊裡的值真的等於整頁該密度」由 `scripts/tests/test-density-subtree-token-parity.mjs` 在瀏覽器裡實算(用 `var()` 組出來的值 C5 看不到)。

擋不住、靠審查的人看分類表那一句 `why`:

- **這顆值的主人是誰、該歸哪一類** —— 機器只確認有登記、登記不互相打架。
- **該不該開這顆 token**(兩個值現在相等是巧合還是必須同步) —— 閘 C9 只抓得到幾種明顯的:只有主人自己在讀、主人以外也沒有程式寫它、又不切換;唯一的讀者只在程式裡量它的值;只被同檔公式當輸入卻沒寫明;沒有任何執行期讀者(寫了保留類別 `retain` 的不算)。兩個元件各讀一次、其實不必同步的值,看不出來。
- **跟別的主人同開頭**。
- **元件程式裡寫死一個本來該用共用刻度的數字**、字串拼出來的名字(`var(--color-${hue}-1)`)。
- **設計系統以外的產品 repo** —— 同一條檢查要由產品 repo 自己跑。

世界級同樣這樣分工:Atlassian 把「要不要新增一個可重用的 token」交給人先判斷,工具只守公開名單([來源](https://unpkg.com/@atlaskit/tokens@20.11.0/.agents/skills/add-design-tokens/SKILL.md));Carbon 用測試比對公開介面快照([來源](https://github.com/carbon-design-system/carbon/blob/f5bdc21a0933baca91875e618f07141ff708cbe7/packages/themes/tokens/README.md))。

---

## 世界級對照

- **有沒有元件層**:Primer(「base, component/pattern, functional」,[ADR-006](https://github.com/primer/primitives/blob/47736486bf67b2a14ba1ada61fa0f57af29bb875/contributor-docs/adrs/adr-006-naming-design-tokens.md))、Material(「Each component token maps to a system token」,[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/theming/README.md))、Ant([來源](https://github.com/ant-design/ant-design/blob/615d1baef4a4d3197bd611651e6415d15d8bb4ca/docs/react/customize-theme.en-US.md#L54))、Spectrum 都有;Carbon 有、但只有顏色([來源](https://github.com/carbon-design-system/carbon/blob/f5bdc21a0933baca91875e618f07141ff708cbe7/packages/themes/tokens/README.md#L15));Polaris 的 `--pc-*` 是私有的,產品用到會被 lint 標出([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/tools/stylelint-polaris/rules/conventions-custom-property-allowed-list.mdx#L37))。本 DS 選三類,因為已經有一批事實上屬於單一元件的值,兩層放不下(AI 推導)。
- **元件的值跟著元件放**:Carbon「Component tokens start with the name of their component and live in the file named after it」([來源](https://github.com/carbon-design-system/carbon/blob/f5bdc21a0933baca91875e618f07141ff708cbe7/packages/themes/tokens/README.md))。
- **元件的值只給主人用**:Spectrum「Use them only for their intended component or implementation」([來源](https://github.com/adobe/spectrum-design-data/blob/dcc5be988f302a727233ec45c88c0bca16e899ed/docs/s2-docs/foundations/design-data/design-tokens.md))、Carbon「should never be used for anything other than their own component」([來源](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/color/tokens.mdx#L52-L55))。本 DS 比它們寬:設計系統內的元件可以互讀來對齊,別的元件也可以寫(第 0 題 (c))。
- **產品能不能改 token —— 兩派**。不開放(本 DS 採,user 的決定,原話見「誰可以讀」):Polaris「Avoid overriding the styles of Polaris components in your SCSS.」([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/tools/stylelint-polaris/rules/conventions-selector-disallowed-list.mdx#L17))、React Spectrum「In general, customizing Spectrum design is discouraged」([來源](https://github.com/adobe/react-spectrum/blob/360e35170568dfc99a2baaa78e6b7bdd36458d91/packages/dev/docs/pages/react-spectrum/styling.mdx#L33-L34))。開放:[Material Web](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/theming/README.md#L40-L48)、[Spectrum CSS](https://github.com/adobe/spectrum-css/blob/70d3660a992a98837d8177d8c25dc5a282e8f361/README.md#L51)、[Ant](https://github.com/ant-design/ant-design/blob/615d1baef4a4d3197bd611651e6415d15d8bb4ca/docs/react/customize-theme.en-US.md#L112)、[Carbon](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/themes/overview.mdx#L63-L68)。
- **共用刻度是主要入口**:Spectrum「Semantic tokens are the primary way consumers interact with Spectrum design tokens.」([來源](https://github.com/adobe/spectrum-design-data/blob/dcc5be988f302a727233ec45c88c0bca16e899ed/docs/s2-docs/foundations/design-data/design-tokens.md#L95))。
- **原料不直接用**:Primer「Base color tokens don't respect color modes and should never be used directly in code or design.」([來源](https://primer.style/foundations/color/overview))。

---

## 相關

- [`token-registry.json`](./token-registry.json) — 分類資料(唯一一份)
- `README.md`(tokens charter)— 資料夾地圖
- `color/color.spec.md` — 原料與語意色的具體規則(含標籤 / 頭像直接讀原料的分類色用途)
- `uiSize/uiSize.spec.md` — 共用尺寸刻度
- `typography/typography.spec.md`、`radius/radius.spec.md`、`opacity/opacity.spec.md`、`motion/motion.spec.md`、`layoutSpace/layoutSpace.spec.md`、`elevation/elevation.spec.md`
- 閘:`scripts/gates/static/token-creation-invariant.mjs`、`scripts/tools/token-twin-invariant.mjs`
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/token-system.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `agent-panel.spec.md`
- `color.spec.md`
- `command.spec.md`
- `data-table.spec.md`
- `layoutSpace.spec.md`
- `orphan-tokens.spec.md`
