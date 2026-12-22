---
component: Empty
family: composite
variants: {}
sizes: {}
traits:
  - isStructural
benchmark:
  - Ant Design Empty: github.com/ant-design/ant-design/tree/master/components/empty
  - Polaris EmptyState: github.com/Shopify/polaris/tree/main/polaris-react/src/components/EmptyState
---


# Empty 設計原則

**空狀態視覺元件**——容器內沒有內容時的提示(內容左右置中;上下放哪見「垂直定位」)。Table、Page section 等需要空狀態的元件統一消費(下拉選單的 0 筆**不是** Empty 的場景,見「何時不用」)。

## 定位

一個 **layout pattern**(不是 field-level 元件)。它排列 icon / title / description / action 成居中垂直堆疊,間距固定不隨 density 變(見「間距」段)。

預設只有 description——icon / title / action 全部可選。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **Table / list / grid 空狀態**：DataTable 查無資料、搜尋無結果
- **Page section 無內容**：dashboard widget 暫無資料、設定頁未建立任何項目
- **初次引導**：讓使用者首次使用時知道「這裡會放什麼」+ 有 CTA 建立
- **容器級無權限提示**（2026-07-04 Q7 原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269）：卡片 / 區塊 / 面板內容因權限不可見 — **必附 request-access 類 action**（對齊 Atlassian「Request access」empty state 官方範例([empty-state examples](https://atlassian.design/components/empty-state/examples)「You don't have access to this work item … Request access」)+ Carbon error-management scenario([empty states pattern](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states)「Permissions issue … Suggest steps or process to request access.」);皆 2026-11-05 讀回）；整頁 403 同樣必附這類 action，組法見「整頁狀態」
- **整頁 404 / 403**:打開的那一頁不存在、或沒有權限看 —— Empty 放在 AppShell 主內容區、靠上(「垂直定位」那一張表「整頁 404 / 403」那一列),見「整頁狀態」

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| Loading 中(資料還沒來) | `Skeleton` / `CircularProgress` | Empty 是「確定沒有」,Loading 是「還沒確定」 |
| 下拉選單 0 筆 / 搜尋無結果(SelectMenu / Select / Combobox / PeoplePicker / Command) | 一列 `MenuItem message`(`CommandEmpty` own) | 選單裡的 0 筆只是一句提示,沒有解釋、圖示與動作;走選項的列幾何、與 1 筆等高(`../SelectMenu/select-menu.spec.md`「Empty state」,2026-09-08) |
| 錯誤 / 失敗狀態 | `Alert` + 重試按鈕 | Error 需要明確告知「發生什麼問題」+ 解決途徑，Empty 是中性提示 |
| Disabled 狀態 | 禁用元件本身 | Empty 是「沒東西」，disabled 是「不能操作」 |

```
      [Icon(Avatar 包覆)]   ← 可選
      [Title]                ← 可選
      [Description]          ← 唯一必有
      [Action]               ← 可選
```

(全部居中垂直堆疊;間距原則見「間距」段,具體 class / px 對照見 anatomy stories)

## Slots

- **Icon**(`icon?: LucideIcon | ReactElement`,預設無):LucideIcon 會自動包 48px neutral Avatar + 28px icon;ReactElement 原樣渲染(consumer 可自帶 Illustration、ColorAvatar、CircularProgress)
- **Title**(`title?: string`,預設無):主要標題,foreground + medium 字重,居中;標籤預設 `span`,要 heading 時 `titleAs`(見「A11y 預設」Title slot heading level)
- **Description**(`description: string`,必填且不得為空):說明「缺什麼／為何空／下一步」的文字,次要色、居中。Icon、title、action 都不能取代 description
- **Action**(`action?: ReactNode`,預設無):CTA Button 或任何操作,居中

## 間距

固定值,不隨 density 變(Empty 是展示性元件,不是工作區域元件——展示性文字不跟 field-height tier 連動):

- **Icon → Title/Desc**:視覺 → 文字過渡需充足呼吸空間(48px icon 尺寸不宜貼近文字)
- **Title → Description**:緊密配對(同資訊塊,對齊 item-layout canonical 的 label ↔ desc gap)
- **Description → Action**:資訊 → 行動的視覺暫停,引導使用者注意 CTA

Empty **外面**的上下(上下留白、置中或靠上)也由 DS 擺,消費端不寫 —— 照「垂直定位」的判準和那一張表選寫法(三種:不傳 `placement` / `page` / `framed`);左右照容器的左右內距(「文字不限寬」)。

## Typography

- **Title**:body-lg + medium 字重 / foreground 色(主要閱讀重量)
- **Description**:字級跟 `RowSizeContext` 對齊——standalone(無 context,fallback `md`)或 `sm`/`md` row 子樹 = body tier(14px);渲染在 `lg` 的 `RowSizeContext` 子樹內時自動升 body-lg(16px),跟那一區的字級對齊(實際放 Empty 的地方:DataTable、FileViewer、FileUpload、看板,見「現有消費者」)。色彩條件式:有 title / action 時走 **`fg-secondary`**(次要閱讀色,與 title 形成主次層級);孤身 description(無 title / action)時走 **`fg-muted` placeholder 等級色**(跟 input placeholder 同色,提示「這裡暫時沒內容」);disabled context 時走 `fg-disabled`

完整 slot / gap / typography 的 class 與 px 對照見 anatomy `Overview`(Slot 與 Spacing)+ `SlotCombinations`(Slot 間距規則)stories。

## 文字不限寬

Description **不加 max-width**。文字置中(由 `items-center` 居中,span 收縮成內容寬度,非 w-full),行寬由容器 padding 控制。文案設計者自己規劃換行(文案長度 = 設計的一部分),Empty 不該強制截斷。

## 垂直定位(DS 擺,消費端不寫上下 class)

Empty 自己水平居中;**上下的位置也由 DS 擺**:照下面的判準和那一張表選寫法,值只住 DS(`empty.tsx` `PLACEMENT_CLASS`、`layoutSpace.css`、DataTable)。消費端不在 Empty 上、也不在直接包住它的那個外層寫上下內距 / 外距 / 高度 / 置中(例:`<div className="py-12"><Empty …/></div>` 的 `py-12`;有框的外層像卡片,左右內距是框自己的,照常寫;上下兩個例外:卡片裡只有空狀態時,上下由 Empty 給(`placement="framed"`,卡片不寫上下內距);卡片裡靠上的空狀態是最後一塊時,卡片的底內距寫 0 —— 兩條都見下方「每一列怎麼做到」;哪些寫法算數,以表後「不寫的上下 class」為準)。

**判準**(2026-12-09 user 定「看空狀態取代的那一塊」;2026-12-12 user 定方向「預設靠上,上下兩邊都是畫出來的邊才置中」,同日再定上下留白的值;各次的原話與來源總帳在本段最後「來由」):

1. **先看容器的高度**。高度跟著內容走(表格只有 `maxHeight` 上限、`height="hug"` 的對話框、區塊卡片)→ 這一塊有框(表格框、對話框的標頭與底部列、卡片框),但沒有多出來的空間可置中:空狀態自己撐出那一塊的高,**上下各 `--layout-space-bottom`**(48,一份結論留白),沒有「置中 / 靠上」之分。
2. **容器高度固定或撐滿、有多出來的空間時**(`height="fill"` 的對話框〔預設〕、側滑面板、AppShell 右側面板與主內容區、定高的區域)→ 看**空狀態取代的那一塊**的上下兩邊,不是看外面的容器有沒有框:
   - 上下兩邊都是畫出來的邊(框線、分隔線、標頭、底部列)→ 這一塊算**有框** → 在這一塊裡**上下置中**。
   - 有任何一邊不是:是別的內容(例:上方的邀請欄)、是視窗邊緣(**視窗邊緣不算邊**)、或根本沒有邊(頁面區段)→ 這一塊算**無框** → **靠上**,上下各 2 × `--layout-space-bottom`。

例:對話框有框,但「邀請欄 + 成員清單」清空後,空狀態那一塊的上緣是邀請欄、不是框 → 無框 → 靠上。置中要有看得見的上下邊界才看得出「中」;上緣是別的內容時,置中會被看成偏下。user 原話(2026-12-09,逐字):「但其實可以置中的空狀態都是有明確視覺邊線的吧？否則視覺上會很容易有空狀態偏下的情況，例如邀請下的空狀態如果置中就很容易偏下？」沒有底部區的 AppShell 右側面板、沒有底部列的側滑面板:上緣是標頭、下緣是視窗底 → 無框 → 靠上,跟左邊主內容區的空狀態同一種位置。

**一翻兩瞪眼:放在哪就怎麼寫**(放哪只寫在這一張表;「位置」欄都是上面判準的結果)

| 空狀態放在 | 那一塊的上下兩邊 | 位置 | 寫法 |
|---|---|---|---|
| 表格沒有資料 | 高度跟著內容(判準 1) | 自己撐出高度、上下各 `--layout-space-bottom`(空狀態格) | DataTable `emptyState`,不傳 `placement` |
| 對話框(`height="fill"`,預設)/ 有底部列的側滑面板 / 有底部區(`footer`)的 AppShell 右側面板,主體只有空狀態(含標頭內含分頁的某一頁、左導覽 + 右內容的右欄) | 上 = 標頭,下 = 底部列、底部區或框 → 有框 | 置中 | `DialogBody` / `SheetBody` / 面板主體裡只放一個 Empty,不傳 `placement` |
| `height="hug"` 的對話框,主體只有空狀態 | 高度跟著內容(判準 1) | 自己撐出高度、上下各 `--layout-space-bottom`(主體上下內距) | 同上一列 |
| 沒有底部區的 AppShell 右側面板(`AppShellAside`)/ 沒有底部列的側滑面板,主體只有空狀態(含面板標頭內含分頁的某一頁) | 上 = 標頭,下 = 視窗底 → 無框 | 靠上 | 面板主體 / `SheetBody` 裡只放一個 Empty,不傳 `placement` |
| 有框、高度固定或撐滿的區域(AI 面板新對話、預覽舞台、定高面板) | 標頭、輸入框、框線 → 有框 | 置中 | `<Empty placement="framed">` |
| 有框、高度跟著內容走的區塊卡片,裡面只有空狀態 | 高度跟著內容(判準 1) | 自己撐出高度、上下各 `--layout-space-bottom`(與表格同值) | `<Empty placement="framed">`;卡片只寫左右內距,上下不寫、不給最小高度 |
| 對話框 / 卡片 / 面板裡,**上方還有別的內容**(邀請欄下的清單清空、表單下的清單) | 上緣是別的內容 → 無框 | 靠上 | `<Empty placement="page">` |
| AppShell 主內容區只有空狀態(整頁 404 / 403)、主內容區直接放的分頁內容(頁首分頁的 `TabsContent`)只有空狀態 | 沒有邊(分頁內容上緣是分頁列)→ 無框 | 靠上 | 主內容區 / 那個 `TabsContent` 裡只放一個 Empty,不傳 `placement` |
| 其他頁面區段、其他沒有外框的分頁內容、看板搜尋無結果 | 沒有邊 → 無框 | 靠上 | `<Empty placement="page">` |
| 下拉選單 / 選擇器 0 筆 | — | 不用 Empty | 選單訊息列(「現有消費者」SelectMenu 那一列) |

**每一列怎麼做到**(實作細節,不是另一套規則;放哪只看上表)

- **表格**:空狀態放進 DataTable 的 `emptyState`,表格自己擺:空狀態格上下各 `--layout-space-bottom`(「現有消費者」DataTable 那一列)。
- **對話框 / 側滑面板的主體只有空狀態**:不用寫 class。主體至少撐滿看得到的高(ScrollArea `fillY` + 內層 `min-h-full`),只放一個 Empty 時由 `layoutSpace.css` 擺在看得到的範圍正中、上下同值(範例 Dialog 展示「主體只有空狀態」、Sheet 展示「主體只有空狀態(有底部列)」);`height="hug"` 的對話框主體跟內容一樣高、沒有多出來的空間:`layoutSpace.css`「跟著內容高的對話框」認 `DialogContent` 的 `data-dialog-height="hug"`,把主體上下內距改成各 `--layout-space-bottom`(範例 Dialog 展示「跟著內容高:主體只有空狀態」,test-only)。**沒有底部列的側滑面板**(`SheetContent` 裡沒有 `SheetFooter`)主體下緣是視窗底 → `layoutSpace.css`「側滑面板沒有底部列」把主體的上下內距歸 0、Empty 上下各 `calc(var(--layout-space-bottom) * 2)`(同 `placement="page"`,範例 Sheet 展示「主體只有空狀態(沒有底部列)」)。兩種設定對話框一樣算:**標頭內含分頁**的某一頁只放一個 Empty(沒選中的分頁是藏起來的,不算);**左導覽 + 右內容**的右欄只放一個 Empty(右欄的 ScrollArea 同樣 `fillY` + 內層 `min-h-full`,`../../patterns/overlay-surface/overlay-surface.spec.md`「Body overflow canonical」模板)。整個表單的儲存 / 還原這類按鈕放 `DialogFooter` 或該欄欄底,不是 Empty 的動作(`../Dialog/dialog.spec.md`「Footer 按鈕」)。
- **AppShell 右側面板的主體只有空狀態**:不用寫 class。面板主體(`AppShellAside` 的捲動區)裡唯一看得見的是 Empty(或唯一看得見的分頁面板裡只有一個 Empty,這時 `TabsContent` 不給上外距)時:**沒有底部區** → `layoutSpace.css`「其他 DS 容器」給 Empty 上下各 `calc(var(--layout-space-bottom) * 2)` —— 結果同 `placement="page"`(面板標頭底 → 空狀態頂 = 2 × bottom),捲動區的內容層不改;**有底部區**(`footer`,`data-app-shell-aside-footer`,上緣是框線)→ `layoutSpace.css`「右側面板有底部區」把捲動區的內容層改成至少撐滿可視高的上下排,Empty 在標頭與底部區之間置中、上下同值,放不下整區捲動(同有底部列的側滑面板;範例 `AppShell`「右側面板主體只有空狀態(有底部區)」,test-only)。左右照面板內容自帶(`../AppShell/app-shell.spec.md`「Aside body padding」;範例 `AppShell`「右側面板還沒選議題」左右 `loose`)。
- **AppShell 主內容區 / 主內容區直接放的分頁內容只有空狀態**:不用寫 class。主內容區(`<main>`)裡唯一看得見的是 Empty,或主內容區直接放的分頁面板(`TabsContent` 是 `<main>` 的直接子層,頁首分頁的接法)裡只有一個 Empty → `layoutSpace.css`「其他 DS 容器」給 Empty 上下各 `calc(var(--layout-space-bottom) * 2)`(同 `placement="page"`);這時 `TabsContent` 不給它預設的上外距(`../Tabs/tabs.spec.md`「TabsContent 與 TabsList 間距」),分頁列 → 空狀態那一段只由 Empty 給。DS 只在判得出那一塊沒有框的地方自動擺:其他地方的分頁內容(自己寫的卡片裡、頁面上另包一層的)DS 判不出有沒有框,不自動擺 —— 沒有外框的照上表傳 `placement="page"`,有框的卡片照卡片那一列。有傳 `placement` 的 Empty 一律照它自己的 placement,`TabsContent` 的上外距也照舊。範例 `AppShell`「整頁 404 / 403」、「看板檢視頁」的另外兩個分頁。
- **`placement="framed"`**(有框):Empty 上下各一段以 `--layout-space-bottom` 為基準、可伸縮的留白(`empty.tsx` 前後兩個偽元素)。放在高度跟著內容的區塊卡片裡沒有多出來的高 → 上下各 `--layout-space-bottom`。放在高度固定或撐滿的區域時撐滿那個區域剩下的高、內容置中、上下同值 —— 多出來的高等量加到上下,區域比「內容 + 上下各 bottom」矮時上下等量縮、仍在正中,不因留白溢出或提早捲動(畫面與 2026-12-12 前只置中相同);那個區域要是上下排的容器(`flex flex-col`),或裡面只放這一個 Empty。
- **置中的空狀態放不下時(視窗很矮、說明很長)→ 放得下置中,放不下整區捲動**:和對話框主體同一套 —— 那一區本身是捲動區(`ScrollArea` `fillY`),裡面至少撐滿看得到的高再置中;放不下時跟著內容長高、整區從頂開始捲,視窗縮放時位置連續、不跳,不會上下兩頭被標頭 / 輸入框蓋住;放得下時和置中的畫面相同。自己置中的捲動區:`<ScrollArea fillX fillY>` 裡直接放 `<Empty placement="framed">`,左右內距寫在 Empty 上(AgentPanel 新對話 `../../stories-helpers/scene/agent-demo.tsx#DemoConversation` 左右 `loose`;FileViewer 不支援的檔案 `../FileViewer/file-viewer.tsx#FallbackRenderer` 四邊 `p-8`,帶 `@empty-placement-ok` 理由),上下不寫。捲動區照 ScrollArea 預設可用 Tab 聚焦,放不下時鍵盤捲得到。
- **區塊卡片(高度跟著內容走)**:判準第 1 條 —— 卡片貼著內容、沒有多出來的高,空狀態自己撐出卡片的高,上下各 `--layout-space-bottom` 由 Empty 給(`placement="framed"`;DS 沒有卡片元件,值仍由 DS 給)。卡片只寫左右內距,上下不寫(寫了會疊在 48 上)、不給最小高度。與表格的空狀態格同值:整個表格框起來看也是一張區塊卡片(user 2026-12-12 問句,見「來由」)。範例 Empty 展示「權限不足」。
- **`placement="page"`**:Empty 上下各 `calc(var(--layout-space-bottom) * 2)`;左右照容器(主內容區內距 0 時,左右 `--layout-space-loose` 寫在 Empty 的 `className`,同「整頁狀態」)。上方有別的內容時,上面那一段從那個內容的底量到空狀態的頂(範例 `Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」:對話框裡邀請欄下的成員清單清空;量測 `scripts/gates/browser/header-first-gap-invariant.mjs`)。
- **靠上的空狀態,下面那一段也只由 Empty 給**:Empty 直接放在 DS 給上下內距的主體裡(DialogBody / SheetBody / SurfaceBody 這類帶 `data-layout-body` 的主體)、又是最後一塊時,主體的底內距歸 0(`../../tokens/layoutSpace/layoutSpace.css`「靠上的狀態」),空狀態底 → 主體底 = 2 × `--layout-space-bottom`,不再加主體自己的 48(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「同一段距離只由一層給」;量測 `scripts/gates/browser/layout-body-edges-invariant.mjs`)。
- **自己寫的有框卡片裡,靠上的空狀態是最後一塊**(例:搜尋框 + 清單的卡片搜不到):DS 沒有卡片元件(`../../patterns/header-canonical/header-canonical.spec.md`「何時不用」),上一條的自動歸 0 只在 DS 主體上;自己寫的卡片照同一條規則手寫 —— 空狀態出現時卡片的底內距寫 0(例:`p-[var(--layout-space-loose)]` 再加 `pb-0`),空狀態底 → 卡片框 = 2 × `--layout-space-bottom`,跟 DS 主體一樣,不再疊卡片自己的內距。只改底那一邊;上、左右照常。範例 `Patterns/Item Anatomy`「列後面的三個位置」對話 / 通知面板搜不到時;量測 `scripts/gates/browser/header-first-gap-invariant.mjs`。外部做法(2026-12-10 讀原始碼):卡片與空狀態各自帶上下內距、疊在一起不扣 —— PatternFly 空狀態上下各 `spacer--xl`、卡片主體底 `spacer--lg`(https://github.com/patternfly/patternfly/blob/main/src/patternfly/components/EmptyState/empty-state.scss 、https://github.com/patternfly/patternfly/blob/main/src/patternfly/components/Card/card.scss );Polaris 空狀態 `paddingBlockEnd="1600"`、卡片 `padding` 400(https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/EmptyState/EmptyState.tsx 、https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Card/Card.tsx );shadcn 卡片 `py-6`(https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/card.tsx );本 DS 照自己的規則 4 不疊(`../../tokens/layoutSpace/layoutSpace.spec.md`,DS 內既有規則優先於外部對照)。

各條的出處與日期見本段最後「來由」。

**不寫的上下 class**(BL-357)【AI 推導:段首「值只住 DS」的落地】:
- **Empty 自己的 `className`**:不寫上下內距 / 外距(`p` `py` `pt` `pb` `m` `my` `mt` `mb`,值 0 除外;`my-auto` 也算;帶 `md:` 這類前綴一樣)、`gap` / `gap-y` / `space-y`(Empty 裡面的間距是「間距」段的固定值)、高度(`h` / `min-h` / `max-h`)、置中(`justify-center` `place-content-center` `self-center` `place-self-center`)。左右(`px` 等)照容器的左右規則可寫。
- **直接包住 Empty 的那個外層**(Empty 是它裡面的第一樣東西;例:`<div className="py-12"><Empty …/></div>`;條件式 `{cond && <Empty …/>}` / `{cond ? <Empty …/> : …}` 也算):不寫讓 Empty 上下置中的 class(上下排的 flex 的 `justify-center`、左右排的 flex / grid 的 `items-center`、`place-*-center`、`content-center`);這個外層若是自己寫的標籤(`<div>` / `<section>` 這類)、又沒有框(沒有 `border` / `shadow` / `ring`),也不寫上下內距 / 外距。有框的外層,左右內距是框自己的,照常寫;裡面只有空狀態時上下由 Empty 給(上方「每一列怎麼做到」區塊卡片那一條),上方還有別的內容時上內距照常寫、底那一邊的例外見上方自己寫的有框卡片那一條。
- **自己寫的、沒有框的標籤裡直接放 Empty,要傳 `placement`**(例:`<section><Empty …/></section>` → `<Empty placement="page" …/>`):不傳 = 上下 0,和上表不一樣。那個標籤宣告 `data-layout-body`(DS 的撐滿 / 貼內容層,由 `layoutSpace.css` 擺,同 DialogBody / SheetBody)不算。
- **寫在 `style={{…}}` 裡的也算**:Empty 自己、與上一條那種外層(自己寫的、沒有框的標籤)的 `padding` / `margin` 與 `…Top` / `…Bottom` / `…Block` / `…BlockStart` / `…BlockEnd`,值 0 除外(簡寫只看上下那兩格,`margin: '0 auto'` 不算)。
- 機械:`packages/design-system/ds-canonical/hooks/check_pattern_invariants.sh` C.8(寫入當下擋;DS 與產品同一支,DS 的 PR CI 由 `scripts/gates/static/hook-ci-replay-invariant.mjs` 對整棵樹重播)。看得到的範圍:寫在標籤上的 class(含 `cn(…)` 與條件式裡的字串)與 `style={{…}}` 物件(值不是直接寫死的數字 / 字串的照擋:證明不了是 0);「要傳 `placement`」只判裡面第一樣東西就是 Empty、自己寫的、又沒有框的標籤(寫了 `{...props}` 展開的當作有傳)。看不到:Empty 經變數傳進容器(例:DataTable 內部的 `{emptyContent}`)、Empty 直接放在元件裡(大寫開頭的標籤,例:`ScrollArea`)或檔案最外層(外層在別的檔)、Empty 不是外層裡的第一樣東西(例:清單清空後換成 Empty 的那一格)、`style={變數}`、條件式 `{cond && <Empty/>}` / `{cond ? <Empty/> : …}` 的條件裡 `<` 緊接字母(例:`a<b`、`x <limit`、泛型 `Array<T>`、字串 `"<none>"`;會被當成前面還有別的標籤,Empty 就不算第一樣東西)。真有理由不照表,在 Empty 標籤或外層標籤所在的行、或它的上一行寫 `@empty-placement-ok: <理由>`(例:FileViewer 舞台四邊 `p-8`)。

世界級(元件自己擺上下,不交給呼叫端;2026-12-08 讀回):shadcn/ui Empty 根節點自帶內距與撐滿置中([empty.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/empty.tsx)「flex min-w-0 flex-1 flex-col items-center justify-center gap-6 rounded-lg border-dashed p-6 text-center text-balance md:p-12」);PatternFly EmptyState 用參數撐滿容器([EmptyState.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/EmptyState/EmptyState.tsx)「Cause component to consume the available height of its container」)。

世界級(整頁靠上、容器裡置中):PatternFly([empty-state.md](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/empty-state/empty-state.md)「On a desktop, a full-page empty state should contain a 3xl spacer at the top」「Empty states inside a table, card, or wizard should always be horizontally and vertically centered on their background.」);eBay Playbook([empty states](https://playbook.ebay.com/design-system/patterns/empty-states)「The empty state content is vertically aligned to the top of the page.」);皆 2026-11-28 讀回。

### 為什麼預設靠上、上下兩邊都是畫出來的邊才置中

有框的那一塊上下兩邊都是畫出來的邊 —— 使用者看得出「這個框裡面是空的」,也看得出框的中間在哪。置中把 Empty 放在框的正中,看起來安定。

無框的那一塊少了畫出來的上邊或下邊 —— 置中的話 Empty 看起來不在中間:上緣是別的內容時看起來偏下;下緣是視窗底時,那一塊的高度跟著視窗變、空狀態跟著視窗上下跑,也跟左邊主內容區靠上的空狀態對不齊【AI 推導 2026-12-12】;完全沒有邊時不知道空的範圍有多大。靠上、上下各 2 × `--layout-space-bottom`(`placement="page"`)讓 Empty 有固定的位置,用留白本身說「這裡是空的」,取代框線的作用。

有框時框已說明範圍,一份結論留白(`--layout-space-bottom`,48)就夠;無框時留白要取代框線,所以兩份(2 × bottom,96)【AI 推導 2026-12-12:協調者的說法,user「照你建議」核准的是值】。

容器高度跟著內容走時沒有多出來的空間,置中和靠上是同一個畫面 —— 所以這種容器不分置中 / 靠上(判準第 1 條),上下各一份結論留白。

### 來由(變更紀錄;規則只看上面)

- **2026-11-27**(產品 canary 回報 H10):對話框 / 側滑面板的主體只放一個 Empty 時自動置中【AI 推導:既有規則的落地】。
- **2026-11-28**:「放得下置中,放不下整區捲動」【AI 推導:同 DialogBody 的最小高度 + 整區捲動;起因 = 研究頁第 2 節「內容量」表那一列與 AI 面板 1440×220 實測兩頭溢出,user 2026-11-28 追問(問句,逐字節錄)「難道不是在正確的地方設定最小高度然後視窗過小可以捲動？」】。
- **2026-12-01**(BL-151):同一條也認兩種設定對話框(標頭內含分頁、左導覽 + 右內容)【AI 推導:既有規則的落地】。
- **2026-12-08**(BL-357):起因 = user 2026-12-08 在 0.1.0-beta.162 對話裡回報(逐字)「題外話，empty state下游在使用的時候，ai 很常常不顧原則，上下的間距看起來都跟我們 ssot不一樣」,並補充(逐字)「補充一下，我講得不是 workspace是其他地方」。修前本段標題是「Consumer 容器的責任」,值只寫在本段散文裡,各處照散文各寫一份:有框的容器寫「`flex items-center justify-center min-h-[...]`」(最小高度沒有給值)、無框的容器手寫 `py-[calc(var(--layout-space-bottom)*2)]`、自己置中的捲動區手寫一層 `flex min-h-full flex-col items-center justify-center` 包 Empty。收進 `placement` 與寫入檢查(「不寫的上下 class」)是【AI 推導 2026-12-08:既有規則的落地,值不變】。
- **2026-12-12**(BL-392,0.1.0-beta.162):AppShell 主內容區、主內容區直接放的分頁內容(頁首分頁的 `TabsContent`)、AppShell 右側面板只放一個 Empty 時也由 DS 擺,不傳 `placement`。依據 = BL-357 建議原句「有框 / 無框兩種擺法由 DS 自動處理(比照 layoutSpace.css 對 DialogBody / SheetBody「只放一個 Empty」的做法,延伸到 AppShell 主內容區、Card、Tabs 內容、側板等;做不到自動的才開 prop…),消費端不必寫任何上下 class」【AI 推導:這句是協調者寫在 BL-357 的建議,不是 user 原話;user 2026-12-12「這版做」(協調者轉述)核准的是本版做這一項,不是這句的內容】。三處的位置照上表判準(主內容區、分頁內容無框 → 靠上;右側面板有框 → 置中),值與 `placement` 同一組【AI 推導:判準的落地】;`TabsContent` 只放 Empty 時不給上外距是 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 的落地【AI 推導】。Card:DS 沒有卡片元件,上表卡片那一列本來就不傳 `placement`(卡片貼著內容,置中 = 卡片自己的內距),不另做。有傳 `placement` 的照舊(Empty 與 `TabsContent` 的上外距都不變)。同日規格核對發現第一版的分頁內容那一條不分容器 —— 自己寫的有框卡片裡的分頁也被擺成無框(上下 96 / 96、上外距 0),與判準和卡片那一列相反;改成只套在主內容區直接放的分頁面板(DS 判得出沒有框),其他地方的分頁內容照修前(沒有外框的傳 `placement="page"`、有框的卡片照卡片那一列),修前舊列「頁面區段、整頁 404 / 403、沒有外框的分頁內容、看板搜尋無結果」的「沒有外框的」放回;`TabsContent` 不給上外距也只在 DS 自動擺的兩處、Empty 沒傳 `placement` 時【AI 推導:判準的落地】。
- **2026-12-12**(0.1.0-beta.162,同日第二次):判準改成上面的兩條 —— 先看容器高度;高度固定或撐滿時,上下兩邊都是畫出來的邊才置中,其他靠上,視窗邊緣不算邊。起因 = user 看 AppShell 右側面板「右側面板還沒選議題」的畫面,原話(逐字,兩段):「為何我覺得這個空狀態不是置中擺放？如果是其左側主內容區的body區塊的空狀態其實也不是置中吧？那為何右側欄就會變成置中？」「是否應該改為空狀態預設都是靠上，然後我們再找出到底置中的情境和條件是什麼？」協調者提的選項甲(原文):「規則改寫成『預設靠上(上下各 96);空狀態那一塊的上下兩邊都是畫出來的邊線時才置中』,視窗邊緣不算邊線。」user 回覆(逐字,兩段):「基本上是甲的方向」「但是表格的空狀態的高度是否也是空狀態自己撐出來的高度？⏎對話框或是卡片應該也是容器高度已經固定或撐滿才有條件垂直置中？」(⏎ = 原文換行)。**來源總帳**:user 方向核准 =「基本上是甲的方向」;置中須容器固定或撐滿 = user 問句,AI 查證程式後採用(表格只有 `maxHeight` 上限、卡片高度跟內容;對話框分 `fill`(預設,撐滿)與 `hug`(跟內容),`../Dialog/dialog.tsx` `height`)—— 判準第 1 條不是 user 拍板的規則原文。落地:AppShell 右側面板由同日 BL-392 第一版的置中改靠上、沒有底部列的側滑面板改靠上(`../../tokens/layoutSpace/layoutSpace.css`「側滑面板沒有底部列」「其他 DS 容器」),`fill` 對話框、有底部列的側滑面板、`placement="framed"` 照舊置中;表格、`hug` 對話框、卡片的「位置」欄改寫成「自己撐出高度、上下等距」,寫法與畫面不變【AI 推導:判準的落地】。
- **2026-12-12**(0.1.0-beta.162,同日第三次):上下留白的值由 user 定。user 原話(逐字):「我覺得表格的部分應該沒有問題，但我想比較一下主內容區96和48的差別，給我圖看一下⏎⏎然後跟著內容的對話框看是要 48 還是 96,12小得太誇張了⏎跟著內容長高的卡片且又可能放這種空狀態的，通常應該是區塊卡片居多？⏎若是的話確實上下可以跟表格統一，因為整個表格框起來看起來也像是一種區塊卡片？所以可能是類似的視覺邏輯？」(⏎ = 原文換行);看過比較圖(主內容區 96 / 48、跟著內容的對話框 12 / 48 / 96)與協調者的建議(跟著內容的對話框 48、主內容區維持 96、卡片跟表格統一 48)後回(逐字)「照你建議」。**來源總帳**:三個值 = user「照你建議」核准協調者的建議;「卡片跟表格同一套視覺邏輯」= user 問句,協調者建議採用;「為什麼」段「有框一份、無框兩份」= 協調者的說法,【AI 推導】寫成理由。落地【AI 推導:值的落地】:表格空狀態格 `py-12` 改接 `--layout-space-bottom`(畫面不變);`hug` 對話框主體只有空狀態 → 主體上下由 tight(12 / 16)改各 48(`../Dialog/dialog.tsx` `data-dialog-height` + `../../tokens/layoutSpace/layoutSpace.css`「跟著內容高的對話框」);`placement="framed"` 帶上「上下至少各 bottom」(撐滿 / 定高的區域放得下時畫面不變),區塊卡片改傳它(修前卡片照常寫自己的內距、Empty 不傳,範例「權限不足」上下 32 → 48);FileViewer 舞台 `p-8` 改 `px-8`、上下由 `framed` 給。**同日規格核對兩條必修**【AI 推導:判準的落地】:(1) 第一版的「上下至少各 bottom」用上下內距做,撐滿的區域變矮時不再置中(AgentPanel 新對話 1280×300:修前上下 26.5 / 26.5,第一版上 48、下 5、可捲),違反判準第 2 條「上下兩邊都是畫出來的邊 → 置中」→ 改成上下兩段以 bottom 為基準、可伸縮的留白:跟著內容高的卡片仍各 48,撐滿 / 定高的區域與修前相同(置中、不因留白溢出);FileViewer 回到四邊 `p-8`。(2) AppShell 右側面板帶底部區(`footer`,BL-147)時下緣是底部區的上框線 → 上下兩邊都是畫出來的邊,第一版一律靠上與判準相反 → 比照有底部列的側滑面板改置中;沒有底部區的照舊靠上。量測 `scripts/gates/browser/header-first-gap-invariant.mjs` 的 `agentpanel-new-conversation-short`、`appshell-aside-empty-with-footer` 兩格(修前紅、修後綠)。
- **2026-12-09**:判準由 user 定(原話在判準下面)。之前本段只看「容器有沒有外框」;表裡各列的值與既有畫面都不變,變的是「有框」「無框」看的對象(容器 → 空狀態那一塊)。
- **2026-12-09**:卡片那一列 —— 2026-12-08 BL-357 實作時列為待 user;user 看過選項後表示沒有意見,協調者照建議的這一個定,結論和判準推出來的相同(「每一列怎麼做到」卡片那一條)。
- **2026-12-09**:靠上的空狀態下面留多少由 user 定 —— 兩個選項(上下各 96 / 上 96、下 48)裡選了「上下各 96（建議）」;「主體的底內距歸 0」是照 layoutSpace 規則 4 落地的做法【AI 推導 2026-12-09】。
- **2026-12-09**:「不寫的上下 class」補兩條 —— 自己寫的、沒有框的標籤裡直接放 Empty 要傳 `placement`(BL-357 規格核對建議 S1 甲;協調者決定 0.1.0-beta.162 一起補)【AI 推導:段首「值只住 DS」的落地】;寫在 `style={{…}}` 裡的也算(規格核對建議 S3)。
- **2026-12-09**:原本的兩張表(「放在哪就怎麼寫」七列、有框 / 無框兩列的「容器類型」表)合成上面那一張;第二張表裡的做法搬到「每一列怎麼做到」,沿革搬到這裡。別處寫的「有框那一列」「無框那一列」= 那一張表管上下兩邊的那一欄寫有框 / 無框的那幾列,加上「每一列怎麼做到」對應的條目。

## 整頁狀態(404 / 403)

打開的那一頁不存在(404)、或使用者沒有權限看(403)時,不另建元件,用 Empty 放在 AppShell 主內容區。出處:不建元件、Empty 用在整頁 = user 2026-11-26 在第六輪決策卡 C22 選 A,選項原文(逐字)「A:不建元件;Empty 可用在整頁 + AppShell 範例,狀態置中」(選項文字是 AI 寫的、意見欄空白);其中「狀態置中」已由 user 2026-11-28 的選擇取代(第 4 點)。

1. **位置**:AppShell 主內容區(`../AppShell/app-shell.spec.md`「Main slot」),導覽照常 —— 全域標頭、Menu、帳號入口都在,使用者可以直接去別的地方。
2. **標題是 h1**:傳 Empty 的 `title` + `titleAs="h1"`(同「A11y 預設」的 Title slot heading level);這是這一頁唯一的 h1。2026-12-08(BL-357)前的寫法是不傳 `title`、在外層自包 `<h1>` —— 外層一包,上下內距與標題 → 說明的距離都得手寫,畫面相同。
3. **一定附動作**(同「禁止事項」整頁 Empty 但無 action):404 → 回首頁或上一頁;403 → 申請權限 / 聯絡擁有者(同「何時用」容器級無權限提示那一條的 request-access 規則)。
4. **靠上,照「垂直定位」那一張表「整頁 404 / 403」那一列**:主內容區裡空狀態那一塊沒有邊 → 靠上,上下 `calc(var(--layout-space-bottom) * 2)`(主內容區只放這一個 Empty 時由 DS 擺、不傳 `placement`,2026-12-12 BL-392;之前寫 `placement="page"`,值相同)、左右 `loose` 寫在 Empty 的 `className`(主內容區 padding 0;`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1);1440×900 時狀態頂 = 全域標頭底 48 + 96 = 144,視窗變高位置不動。整頁讀取(Empty + 轉圈,`../CircularProgress/circular-progress.spec.md`)、整頁 500、整頁結果之後也站同一個位置(讀完換上別的狀態時不跳)。出處:user 2026-11-28 在 0.1.0-beta.153 協調對話裡看過研究頁([狀態擺放研究](https://claude.ai/artifact/WptDhHVVvqXnBDAs26mGaY))後回覆(逐字節錄)「我覺得是照你建議的甲，因為原本ds就這樣定義」—— 甲 = 研究頁第 6 節「整頁貼上、有框置中」(回到上方「垂直定位」的兩分);同一則後段是三個追問研究的問句,不是另一個決定。取代 C22 選項裡的「狀態置中」(2026-11-26 起整頁曾在主內容區正中)。

【AI 推導 2026-11-26】以下是照上面四點與既有規格推出來的畫面細節,範例照這樣做、等 user 看預覽:
- 主內容欄不放本頁標頭(那一頁不存在 / 看不到,沒有本頁的標題與動作可放);範例用 `primary-header` 版面,側欄開關住在全域標頭裡,拿掉本頁標頭不影響導覽。
- h1 的外觀 = Empty 標題那一格(「Typography」Title:body-lg + medium / foreground),h1 → 說明的距離 = Empty 標題 → 說明的同一個 token(`--item-gap-label-desc-reading-lg`)—— 2026-12-08 起 h1 就是 Empty 的標題那一格(`titleAs`),兩者自然相同。
- 不放圖示:要不要圖示、圖示怎麼放,尚未定,範例不放。2026-12-08 前不放的理由是「標題拿到外層後圖示會排到標題下面,順序顛倒」;改用 `titleAs` 後順序不再顛倒,這一條只剩「尚未定」。

**500(載入失敗)的版面尚未定**:「何時不用」的「錯誤 / 失敗狀態 → Alert」管的是容器內;整頁失敗用不用 Empty、配什麼動作,本次沒有決定(位置已定 = 第 4 點)。

世界級:Atlassian EmptyState 把整頁與錯誤頁放進同一個空狀態元件([usage](https://atlassian.design/components/empty-state/usage)「An empty state can appear as a full screen message or within panels, tables, and other containers.」「Some error messages, such as not found errors, may also fit this component layout.」);Adobe Spectrum IllustratedMessage 同樣兼顧空狀態與錯誤頁([IllustratedMessage](https://react-spectrum.adobe.com/react-spectrum/IllustratedMessage.html)「An IllustratedMessage displays an illustration and a message, usually for an empty state or an error page.」,範例「Error 404: Page not found」「Error 403: Access not allowed」);皆 2026-11-26 讀回。

範例:AppShell 展示「整頁 404 — 打開已刪除的專案連結」「整頁 403 — 沒有權限的私人專案」(`../AppShell/app-shell.stories.tsx#UnreachablePageShell`;組法 = 同檔 `FullPageState`:`<Empty titleAs="h1" title description action className="px-[var(--layout-space-loose)]" />`,直接當主內容區唯一的內容)。閘:`scripts/gates/browser/header-first-gap-invariant.mjs` 的 `appshell-full-page-404` / `appshell-full-page-403`(全域標頭底 → 狀態頂 = 2 × `--layout-space-bottom`、頁面唯一的 h1 = 狀態標題、有動作)。

**來源說明(2026-11-26 更正)**:2026-11-26 前本規格寫「整頁級別的 404 / 無權限 → 專屬錯誤頁面」,並在「何時用」容器級那一行寫「整頁級 403 / 404 仍禁用」。DS 從來沒有「專屬錯誤頁面」這個東西。整頁那句最早在 2026-04-18 的 commit 02f4141b 由 AI 寫入(commit 訊息「新增 何時不用 table(Skeleton loading / Alert error / 專屬 404 / …)」),沒有 user 原話;容器級那一行標的「2026-07-04 Q7 拍板」只涵蓋容器級(Q7 題目只問容器級可否用 Empty),「整頁級仍禁用」是 2026-07-05 commit 7e69aad7 一起寫進來的 AI 建議文字,不是拍板內容。之前的判讀把整頁禁令說成 2026-07-04 拍板,是誤植。

## 邊界案例

- **極長 description**:不截斷、不限寬,自然換行(見「文字不限寬」段)— 文案長度由文案設計者控制
- **動態變空**(filter / search 從有結果 → 無結果):視覺與靜態空狀態完全相同,無轉場;consumer 容器加 `aria-live="polite"` 通知 SR(見「A11y 預設」)
- **全 slot 缺值**:code 不擋空 render,但 description 是唯一必有 slot(見「Slots」段)— 無任何 slot 的 `<Empty>` 渲染成空容器,屬 consumer 誤用

---

## A11y 預設

Empty 是 **non-interactive layout primitive**——本身無 ARIA role(讓 consumer 容器決定 region semantics)。但 consumer 應遵循以下慣例:

| 場景 | Consumer 容器應加 | 為什麼 |
|------|----------------|------|
| Table / List 空狀態 | 表格用 `DataTable` 的 `emptyState`,不手刻 `<table>`;表格與清單要主動通知時,在外層容器加 `aria-live="polite"` | screen reader 在資料載入完成時主動通知「無資料」 |
| Search / Filter 無結果 | container `aria-live="polite"` + 文案明確指向搜尋詞(「找不到符合『XXX』的結果」)| 變動結果需 live region，讓非視覺使用者知道查詢已完成且結果改變 |
| Page section 暫無內容 | `titleAs="h2"`(標題那一格就是 h2,不在外層另包);外層要 `<section>` region 時給 `aria-label`(= 標題的字) | 對齊 WCAG 2.1 SC 2.4.6 標題明確語意 |
| 初次引導(有 CTA) | Action Button 自帶 a11y;無需 Empty 層額外 ARIA | CTA 是真實互動 element,自己的 a11y 足夠 |

**Title slot heading level**:預設標題那一格是 `<span>` + 視覺 typography(不是 heading)。需要 heading 語意時傳 `titleAs`(`h1`–`h6`):只換標籤、外觀不變(整頁 404 / 403 = `h1`,「整頁狀態」第 2 點;頁面區段 = `h2`)。2026-12-08(BL-357)前的寫法是在外層自包 `<h2>{title}</h2>` + 不傳 title —— 外層一包,上下間距與標題 → 說明的距離就得手寫,也是下游上下間距漂的來源之一,改成元件參數。世界級:PatternFly EmptyState `headingLevel`([EmptyState.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/EmptyState/EmptyState.tsx)「The heading level to use, default is h1」,值 `'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'`;2026-12-08 讀回);名字同 DS Calendar `titleAs`(`../Calendar/calendar.spec.md`)。

**Icon slot**:LucideIcon 自動渲染 `aria-hidden="true"`(decorative);ReactElement(自帶 Avatar / Illustration)由 consumer 控制 `aria-hidden` / `alt`(若是 `<img>` 必傳 `alt=""` 表示 decorative)。

**Description 不需 live announcement**:Empty 本身是「靜態空狀態提示」(進入時就空),不是「動態變化結果」。動態變化(filter / search 結果切換)由 consumer 在容器層加 `aria-live`,不在 Empty 內。

世界級對照:
- **Polaris** `<EmptyState>`:heading 固定渲染成 `<Text variant="headingMd" as="p">`(段落,不是可選 level 的標題),元件本身沒有 `aria-labelledby`([EmptyState.tsx#L120-L125](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/EmptyState/EmptyState.tsx#L120-L125))

Empty primitive 不自帶 role；consumer 擁有 table、search region 或 initial-empty 的語境，強加單一 role 會與外層 live-region / describedby contract 衝突。

---

## 消費範例

```tsx
// Table 空狀態(最簡)——交給 DataTable 的 emptyState,表格擺上下(不傳 placement);
// 文案仍點出「缺什麼資料」,避免抽象的「無資料」(見「禁止事項」)
<DataTable columns={columns} data={rows} emptyState={<Empty description="還沒有訂單" />} />

// 搜尋頁 / 篩選後的列表無結果,列表沒有外框 → placement="page"(下拉選單的 0 筆不用 Empty,走 MenuItem message)
<Empty placement="page" icon={SearchX} description="找不到符合的結果" />

// Page 首次引導(完整 slots),頁面區段沒有外框 → placement="page";標題要當區段標題時 titleAs="h2"
<Empty
  placement="page"
  titleAs="h2"
  icon={FolderOpen}
  title="還沒有專案"
  description="建立第一個專案來開始使用"
  action={<Button>建立專案</Button>}
/>

// 有框、高度固定的區域(上下都是框線的定高區)→ placement="framed":撐滿剩下的高、垂直置中(上下同值)
// 區塊卡片(高度跟著內容)也用 framed:<div className="rounded-md border border-border px-[var(--layout-space-loose)]"><Empty placement="framed" … /></div> → 上下各 bottom
<div className="flex h-80 flex-col rounded-md border border-border">
  <Empty placement="framed" icon={Inbox} description="這裡還沒有通知" />
</div>

// 對話框主體只有空狀態 → 不傳 placement,DialogBody 擺(在可視區正中)
<DialogBody>
  <Empty icon={SearchX} title="找不到這個任務" description="它可能已被刪除,或你沒有存取權限" />
</DialogBody>

// 自訂圖片
<Empty
  icon={<img src="/empty-illustration.svg" className="w-12 h-12" alt="" />}
  description="尚無內容"
/>

// ❌ 手寫上下(check_pattern_invariants.sh C.8 擋):改用上面三種之一
<div className="py-12"><Empty description="還沒有訂單" /></div>
<Empty className="my-8" description="還沒有訂單" />
<div className="flex h-full items-center justify-center"><Empty description="還沒有訂單" /></div>
<Empty placement="page" style={{ paddingTop: 64 }} description="還沒有訂單" />
// ❌ 沒有框的頁面區段裡直接放、沒傳 placement(上下 0;C.8 擋)→ <Empty placement="page" …/>
<section><Empty description="還沒有訂單" /></section>
```

## 現有消費者

| 元件 | 消費方式 | Padding 落點 |
|---|---|---|
| DataTable | `emptyState`(字串或節點)放進跨全欄的一格,格裡一層 `flex items-center justify-center py-[var(--layout-space-bottom)]` 包 Empty(高度跟著內容,空狀態自己撐出高度、上下各 bottom;2026-12-12 前寫死 `py-12`,同值;`../DataTable/data-table.tsx` `renderBodyRows`) | DataTable 自己的格(消費端不傳 `placement`) |
| AgentPanel 新對話(DS 元件本身沒有空狀態容器,這一格住在範例輔助檔 `stories-helpers/scene/agent-demo.tsx` 的 `DemoConversation`) | 這一區本身是捲動區 `<ScrollArea fillX fillY className="min-h-0 flex-1">`,裡面直接放 `<Empty placement="framed" className="px-[var(--layout-space-loose)]" icon={<AgentLogo state="attract" size={48} />} title description />`(有框置中:在標頭與輸入框之間的可用範圍正中;放不下整區捲動,見「垂直定位」「每一列怎麼做到」;2026-12-08 前是手寫一層置中的包層) | Empty:`placement="framed"` 置中(撐滿的捲動區裡上下留白等量伸縮,位置與 2026-12-12 前相同)、`className` 只給左右 `--layout-space-loose`,上下不另給 —— 垂直置中的狀態不套規則 2 / 4 的上下距離(user 2026-11-14 在 A5 成品頁的留言 ②,逐字住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2「適用範圍與量法三點」(3);面板算有框、左右為什麼留著【AI 推導】住 `../AgentPanel/agent-panel.spec.md`「附:空狀態」) |
| AppShell 整頁 404 / 403(範例 `../AppShell/app-shell.stories.tsx#FullPageState`) | 主內容區裡直接放 `<Empty titleAs="h1" title description action className="px-[var(--layout-space-loose)]" />`,不傳 `placement`(無框 → 靠上,見「整頁狀態」第 2、4 點;主內容區只放它,DS 擺,2026-12-12 BL-392 前寫 `placement="page"`;2026-12-08 前是手寫包層 + 外層 h1 + Empty 上 `mt-…`) | `layoutSpace.css`「其他 DS 容器」給上下 2 × `--layout-space-bottom`、Empty 的 `className` 給左右 `--layout-space-loose` |
| AppShell 看板搜尋 / 篩選無結果(`../AppShell/_board-view.tsx`) | `<Empty placement="page" icon description … />`(看板沒有外框) | Empty:`placement="page"` |
| 範例裡沒有內容的頁與分頁(`../AppShell/app-shell.stories.tsx#BoardPageNote`) | 主內容區或主內容區直接放的 `TabsContent` 裡只放 `<Empty icon description className="px-[var(--layout-space-loose)]" />`,不傳 `placement`(2026-12-12 BL-392 前寫 `placement="page"`) | `layoutSpace.css`「其他 DS 容器」給上下、`TabsContent` 不給上外距(範例本來就寫 `mt-0`) |
| FileViewer 不支援的檔案(`../FileViewer/file-viewer.tsx#FallbackRenderer`) | 舞台的捲動區裡直接放 `<Empty placement="framed" className="p-8" … />`(有框置中;`p-8` 四邊同值,帶 `@empty-placement-ok` 理由) | Empty |
| SelectMenu | **不再消費 Empty**(2026-09-08):選單訊息列走 `MenuItem message`,由 `CommandEmpty` own(`../SelectMenu/select-menu.spec.md`「Empty state」);spinner-only loading 走 `CommandLoading` 訊息列(列圖示尺寸轉圈) | —(無 Empty) |
| Select / Combobox / PeoplePicker | 透過 SelectMenu → 同上,不消費 Empty | — |

## 禁止事項

- ❌ 把 Empty 拿來當 spinner-only loading host — Empty 是「確定沒有」語意;loading 用 `<Skeleton>`，或用具 accessible name 的 `role="status"` wrapper 包 `<CircularProgress>`。只有一句話說明在載入什麼時才可在 Empty 內含進度視覺（例：「正在載入訂單…」）
- ❌ 把 Empty 拿來顯示 error state(只有 description)— error 需明確 action(重試 / 報告 / 聯絡支援),用 `<Alert>` + 重試 button
- ❌ Empty title / description 文案太抽象(「Nothing here」「No data」)— 應描述「缺什麼資料」+「為什麼空」+「下一步動作」，讓空狀態本身可以指引恢復路徑
- ❌ Action button 用 destructive variant — Empty 是引導 onboarding 心境,destructive 視覺敵意衝突
- ❌ 整頁 Empty 但無 action — user 困惑「我該做什麼」;若該頁本質無 action(等待後台 invite),改用 `Alert` 解釋

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

Empty 是 **pure layout primitive**(排列 icon / title / description / action 成居中垂直堆疊),不是 variant-driven 元件,也無互動狀態:

- **無 ColorMatrix**:Empty 自身不帶任何色彩,bg transparent,text color 全部走 semantic token(`text-foreground` title / `text-fg-secondary` description-with-title / `text-fg-muted` 孤身 description / `text-fg-disabled` disabled context)。Avatar icon 的色彩由 consumer 透過 `<Avatar color="...">` 決定,非 Empty 層級 variant。
- **無 SizeMatrix**:Empty 無 `size` prop;外面的上下由 `placement` 或容器擺(Table 由 DataTable 的空狀態格,上下各 `--layout-space-bottom`;無框 `placement="page"`;有框 `placement="framed"`,見「垂直定位」),固定間距不隨 density 變(展示性元件,見本 spec「間距」段)。
- **無 StateBehavior**:Empty 是非互動展示元件,無 hover / focus / active / selected 互動狀態。CTA button 的互動狀態屬 Button 層級,不屬 Empty。**唯一例外是 disabled context state**(`disabled?: boolean` prop):非互動狀態,但元件支援——disabled 時 title / description 轉 `text-fg-disabled`、icon glyph 轉 fg-disabled(供 FileUpload disabled 等情境消費),預設 false —— 停用是外層容器傳進來的情境狀態,Empty 自己沒有理由預設停用【AI 推導 2026-11-16:原文只寫了相容,這句是讀用法推出來的】。

**Inspector**:提供互動切換式 Inspector(右側 Controls 面板切換 icon / title / description / action),讓 consumer 即時查看 Empty 在不同 slot 組合下的呈現——slot 組合(description only → full)是 Empty 唯一的關鍵決策。

對應 anatomy story:`Overview` + `Inspector`(互動切換)+ `Accessibility` + 元件特有 `ScenarioMatrix`(常見業務場景)+ 元件特有 `SlotCombinations`(slot 組合對照)。

---

## 相關

- `../Avatar/avatar.tsx` — Icon 渲染實作
- `../AppShell/app-shell.spec.md` — 整頁 404 / 403 的位置(主內容區;見本檔「整頁狀態」)
- `../CircularProgress/circular-progress.spec.md` — Loading 狀態(非「空」而是「還沒來」;spinner-only loading 用具 accessible name 的 `role="status"` host)
- `../Alert/alert.spec.md` — Error 狀態（非中性空，是需處理的問題）
- `../FileUpload/file-upload.spec.md` — **本元件 consumer**:FileUpload 預設 children 直接渲染 `<Empty icon={Upload} title description />`,共用 icon+title+desc SSOT
- `../../tokens/typography/typography.spec.md` — Typography tier
- `../../tokens/layoutSpace/layoutSpace.spec.md` — Layout-space token
- `../../patterns/element-anatomy/item-anatomy.spec.md` — label → desc gap(token `--item-gap-label-desc-reading-lg` / primitive `<ItemContent>`)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `app-shell.spec.md`
- `carousel.spec.md`
- `circular-progress.spec.md`
- `date-picker.spec.md`
- `file-upload.spec.md`
- `file-viewer.spec.md`
- `layoutSpace.spec.md`
- `people-picker.spec.md`
- `select-menu.spec.md`
- `skeleton.spec.md`
- `tree-view.spec.md`
