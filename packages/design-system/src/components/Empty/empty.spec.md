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

**空狀態視覺元件**——容器內確定沒有內容時的提示(內容左右置中;上下放哪見「垂直定位」)。Table、Page section 等需要空狀態的地方統一消費。該用 Empty 還是 Alert、Toast → `../Alert/alert.spec.md`「與 Toast / Notice 的分界」的判準表。

## 定位

一個 **layout pattern**(不是 field-level 元件)。它排列 icon / title / description / action 成居中垂直堆疊,間距固定不隨 density 變(見「間距」段)。

預設只有 description——icon / title / action 全部可選。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **Table / list / grid 空狀態**：DataTable 查無資料、搜尋無結果
- **Page section 無內容**：dashboard widget 暫無資料、設定頁未建立任何項目
- **初次引導**：讓使用者首次使用時知道「這裡會放什麼」+ 有 CTA 建立(同一個畫面已經有同一顆新增按鈕時不再放,見「Slots」)
- **容器級無權限提示**【AI 推導】：卡片 / 區塊 / 面板內容因權限不可見 — **必附 request-access 類 action**（對齊 Atlassian「Request access」empty state 官方範例([empty-state examples](https://atlassian.design/components/empty-state/examples)「You don't have access to this work item … Request access」)+ Carbon error-management scenario([empty states pattern](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states)「Permissions issue … Suggest steps or process to request access.」);皆 2026-11-05 讀回）；整頁 403 同樣必附這類 action，組法見「整頁狀態」
- **整頁打不開**:打開的那一頁不存在(404)、沒有權限看(403)、或整頁都載入不出來(例:伺服器沒有回應、500)—— Empty 放在 AppShell 主內容區、靠上(「垂直定位」那一張表「整頁 404 / 403 / 載入失敗」那一列),見「整頁狀態」

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| Loading 中(資料還沒來) | `Skeleton` / `CircularProgress` | Empty 是「確定沒有」,Loading 是「還沒確定」 |
| 下拉選單 0 筆 / 搜尋無結果(SelectMenu / Select / Combobox / PeoplePicker / Command) | 一列 `MenuItem message`(`CommandEmpty` own) | 選單裡的 0 筆只是一句提示,沒有解釋、圖示與動作;走選項的列幾何、與 1 筆等高(`../SelectMenu/select-menu.spec.md`「Empty state」,2026-09-08) |
| 錯誤 / 失敗狀態(例:一份清單或一張卡片載入失敗、送出失敗) | `Alert` + 重試按鈕 | Error 需要明確告知「發生什麼問題」+ 解決途徑，Empty 是中性提示。例外兩種:整頁都載入不出來,見「整頁狀態」;FileViewer 的圖片載入失敗,跟不支援的檔案同一個版面(`../FileViewer/file-viewer.spec.md`「狀態處理的職責邊界」) |
| Disabled 狀態 | 禁用元件本身 | Empty 是「沒東西」，disabled 是「不能操作」 |

## Slots

```
      [Icon(Avatar 包覆)]   ← 可選
      [Title]                ← 可選
      [Description]          ← 唯一必有
      [Action]               ← 可選
```

(全部居中垂直堆疊;間距原則見「間距」段,具體 class / px 對照見 anatomy stories)

- **Icon**(`icon?: LucideIcon | ReactElement`,預設無):LucideIcon 會自動包 48px neutral Avatar + 28px icon;ReactElement 原樣渲染(consumer 可自帶 Illustration、ColorAvatar、CircularProgress)
- **Title**(`title?: string`,預設無):主要標題,foreground + medium 字重,居中;標籤預設 `span`,要 heading 時 `titleAs`(見「A11y 預設」Title slot heading level)
- **Description**(`description: ReactNode`,必填且不得為空;多半是一句字,要替那句字包一層時傳元素,例:FileViewer 看不到內容的說明包成播報區。不放按鈕、清單,動作放 `action`):說明「缺什麼／為何空／下一步」的文字,次要色、居中。Icon、title、action 都不能取代 description
- **Action**(`action?: ReactNode`,預設無):CTA Button 或任何操作,居中;按鈕照預設 `md`(`../Button/button.spec.md`「Size（各檔用在哪）」)。同一個畫面已經有同一顆新增按鈕時,空狀態不再放一顆,說明寫出第一步和按鈕的位置(範例 `empty.stories.tsx#NoTasks`);沒有才放進 Action(範例 `data-table.stories.tsx#EmptyState`)【AI 推導,0.1.0-beta.168】。同類:GitLab 寫頁首那顆在空狀態出現時可能要藏起來(<https://design.gitlab.com/regions/empty-states>);Carbon 列的三種寫法,有一種就是用文字指向畫面上那個元件(<https://carbondesignsystem.com/patterns/empty-states-pattern/>);Primer 鼓勵放一個主要動作(<https://primer.style/product/ui-patterns/empty-states/>)

## 間距

固定值,不隨 density 變(Empty 是展示性元件,不是工作區域元件——展示性文字不跟 field-height tier 連動):

- **Icon → Title/Desc**:視覺 → 文字過渡需充足呼吸空間(48px icon 尺寸不宜貼近文字)
- **Title → Description**:緊密配對(同資訊塊,對齊 item-layout canonical 的 label ↔ desc gap)
- **Description → Action**:資訊 → 行動的視覺暫停,引導使用者注意 CTA

Empty **外面**的上下(上下留白、置中或靠上)也由 DS 擺,消費端不寫 —— 照「垂直定位」的判準和那一張表選寫法(三種:不傳 `placement` / `page` / `framed`);左右照容器的左右內距(「文字不限寬」)。

## Typography

- **Title**:body-lg + medium 字重 / foreground 色(主要閱讀重量)
- **Description**:字級跟 `RowSizeContext` 對齊——standalone(無 context,fallback `md`)或 `sm`/`md` row 子樹 = body tier(14px);渲染在 `lg` 的 `RowSizeContext` 子樹內時自動升 body-lg(16px),跟那一區的字級對齊(實際放 Empty 的地方:DataTable、FileViewer、FileUpload、看板,見「現有消費者」)。色彩條件式:有 title / action 時走 **`fg-secondary`**(次要閱讀色,與 title 形成主次層級);孤身 description(無 title / action)時走 **`fg-muted` placeholder 等級色**(跟 input placeholder 同色,提示「這裡暫時沒內容」);disabled context 時走 `fg-disabled`

完整 slot / gap / typography 的 class 與 px 對照見 anatomy `Overview`(「內容與間距」)。

## 文字不限寬

Description **不加 max-width**。文字置中(由 `items-center` 居中,span 收縮成內容寬度,非 w-full),行寬由容器 padding 控制。文案設計者自己規劃換行(文案長度 = 設計的一部分),Empty 不該強制截斷。沒有空白的長字(搜尋無結果時使用者打的字)在字中斷行,標題也一樣(`../../patterns/element-anatomy/item-anatomy.spec.md`「單行截斷 → tooltip」)。

## 垂直定位(DS 擺,消費端不寫上下 class)

Empty 自己水平居中;**上下的位置也由 DS 擺**:照下面的判準和那一張表選寫法,值只住 DS(`empty.tsx` `PLACEMENT_CLASS`、`layoutSpace.css`、DataTable)。消費端不在 Empty 上、也不在直接包住它的那個外層寫上下內距 / 外距 / 高度 / 置中(例:`<div className="py-12"><Empty …/></div>` 的 `py-12`);左右內距照常寫。上下只有兩個例外(寫法見「每一列怎麼做到」):卡片裡只有空狀態時,上下由 Empty 給(`placement="framed"`,卡片不寫上下內距);卡片裡靠上的空狀態是最後一塊時,卡片的底內距寫 0。哪些寫法算數,以表後「不寫的上下 class」為準。

**判準**(user 2026-12-09、2026-12-12 定;原話與哪些是 AI 推導見本段最後「來由」):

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
| AppShell 主內容區只有空狀態(整頁 404 / 403 / 載入失敗)、主內容區直接放的分頁內容(頁首分頁的 `TabsContent`)只有空狀態 | 沒有邊(分頁內容上緣是分頁列)→ 無框 | 靠上 | 主內容區 / 那個 `TabsContent` 裡只放一個 Empty,不傳 `placement` |
| 其他頁面區段、其他沒有外框的分頁內容、看板搜尋無結果 | 沒有邊 → 無框 | 靠上 | `<Empty placement="page">` |
| 下拉選單 / 選擇器 0 筆 | — | 不用 Empty | 選單訊息列(「現有消費者」SelectMenu 那一列) |

**每一列怎麼做到**(實作細節,不是另一套規則;放哪只看上表)

- **表格**:空狀態放進 DataTable 的 `emptyState`,表格自己擺:空狀態格上下各 `--layout-space-bottom`(「現有消費者」DataTable 那一列)。
- **對話框 / 側滑面板的主體只有空狀態**:不用寫 class,由 `layoutSpace.css` 擺。
  - 主體至少撐滿看得到的高,Empty 在看得到的範圍正中、上下同值。兩種設定對話框一樣算:**標頭內含分頁**的某一頁只放一個 Empty(沒選中的分頁是藏起來的,不算);**左導覽 + 右內容**的右欄只放一個 Empty,右欄的 ScrollArea 要 `fillY` + 內層 `min-h-full`(`../../patterns/overlay-surface/overlay-surface.spec.md`「Body overflow canonical」模板)。
  - `height="hug"` 的對話框跟內容一樣高、沒有多出來的空間 → 主體上下內距各 `--layout-space-bottom`(`layoutSpace.css`「跟著內容高的對話框」)。
  - **沒有底部列的側滑面板**(`SheetContent` 裡沒有 `SheetFooter`)→ 主體上下內距歸 0、Empty 上下各 `calc(var(--layout-space-bottom) * 2)`(`layoutSpace.css`「側滑面板沒有底部列」)。
  - 表單的儲存 / 還原不是 Empty 的動作,放哪看 `../Dialog/dialog.spec.md`「Footer 按鈕」。
- **AppShell 右側面板的主體只有空狀態**:不用寫 class,由 `layoutSpace.css` 擺。條件 = 面板主體(`AppShellAside` 的捲動區)裡唯一看得見的是 Empty,或唯一看得見的分頁面板裡只有一個 Empty(這時 `TabsContent` 不給上外距)。
  - **沒有底部區** → Empty 上下各 `calc(var(--layout-space-bottom) * 2)`(面板標頭底 → 空狀態頂 = 2 × bottom)。
  - **有底部區**(`footer`,`data-app-shell-aside-footer`,上緣是框線)→ 內容至少撐滿可視高,Empty 在標頭與底部區之間置中、上下同值,放不下整區捲動(同有底部列的側滑面板)。
  - 左右照面板內容自帶(`../AppShell/app-shell.spec.md`「Aside body padding」)。
- **AppShell 主內容區 / 主內容區直接放的分頁內容只有空狀態**:不用寫 class。主內容區(`<main>`)裡唯一看得見的是 Empty,或 `TabsContent` 是 `<main>` 的直接子層(頁首分頁的接法)而且裡面只有一個 Empty → `layoutSpace.css`「其他 DS 容器」給 Empty 上下各 `calc(var(--layout-space-bottom) * 2)`,`TabsContent` 不給預設的上外距(`../Tabs/tabs.spec.md`「TabsContent 與 TabsList 間距」)。其他地方的分頁內容(自己寫的卡片裡、頁面上另包一層的)DS 判不出有沒有框,不自動擺:沒有外框的照上表傳 `placement="page"`,有框的卡片照卡片那一列。有傳 `placement` 的 Empty 一律照它自己的 placement,`TabsContent` 的上外距也照舊。
- **`placement="framed"`**(有框):Empty 上下各一段以 `--layout-space-bottom` 為基準、可伸縮的留白。放在高度跟著內容的區塊卡片裡 → 上下各 `--layout-space-bottom`;放在高度固定或撐滿的區域 → 撐滿剩下的高、內容置中、上下同值,區域比「內容 + 上下各 bottom」矮時上下等量縮、仍在正中,不因留白溢出或提早捲動。那個區域要是上下排的容器(`flex flex-col`),或裡面只放這一個 Empty。
- **置中的空狀態放不下時(視窗很矮、說明很長)→ 放得下置中,放不下整區捲動**(user 2026-11-28 追問「難道不是在正確的地方設定最小高度然後視窗過小可以捲動？」;做法同對話框主體【AI 推導】):那一區本身是捲動區,裡面至少撐滿看得到的高再置中;放不下時跟著內容長高、整區從頂開始捲,不會上下兩頭被標頭 / 輸入框蓋住。自己置中的捲動區寫法:`<ScrollArea fillX fillY>` 裡直接放 `<Empty placement="framed">`,左右內距寫在 Empty 上、上下不寫(AgentPanel 新對話 `../../stories-helpers/scene/agent-demo.tsx#DemoConversation` 左右 `loose`;FileViewer 不支援的檔案 `../FileViewer/file-viewer.tsx#FallbackRenderer` 四邊 `p-8`,帶 `@empty-placement-ok` 理由)。捲動區照 ScrollArea 預設可用 Tab 聚焦,放不下時鍵盤捲得到。
- **區塊卡片(高度跟著內容走)**:空狀態自己撐出卡片的高,上下各 `--layout-space-bottom` 由 Empty 給(`placement="framed"`;DS 沒有卡片元件,值仍由 DS 給),與表格的空狀態格同值。卡片只寫左右內距,上下不寫(寫了會疊在 48 上)、不給最小高度。範例 Empty 設計規格「元件檢閱器」。
- **`placement="page"`**:Empty 上下各 `calc(var(--layout-space-bottom) * 2)`;左右照容器(主內容區內距 0 時,左右 `--layout-space-loose` 寫在 Empty 的 `className`,同「整頁狀態」)。上方有別的內容時,上面那一段從那個內容的底量到空狀態的頂(範例 `Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」:對話框裡邀請欄下的成員清單清空;量測 `scripts/gates/browser/header-first-gap-invariant.mjs`)。
- **靠上的空狀態,下面那一段也只由 Empty 給**:Empty 直接放在 DS 給上下內距的主體裡(DialogBody / SheetBody / SurfaceBody 這類帶 `data-layout-body` 的主體)、又是最後一塊時,主體的底內距歸 0(`../../tokens/layoutSpace/layoutSpace.css`「靠上的狀態」),空狀態底 → 主體底 = 2 × `--layout-space-bottom`,不再加主體自己的 48(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「同一段距離只由一層給」;量測 `scripts/gates/browser/layout-body-edges-invariant.mjs`)。只認直接子層:為了 `aria-live` 在外面多包一層就認不到,主體自己的底內距會疊回來 → 改在主體裡、Empty 旁邊放一行一直都在的 `<p className="sr-only" aria-live="polite">` 播報結果(這條判斷略過 `sr-only`;分頁面板裡只認唯一的子元素,那一行放到面板外)【AI 推導】。
- **自己寫的有框卡片裡,靠上的空狀態是最後一塊**(例:搜尋框 + 清單的卡片搜不到):上一條的自動歸 0 只在 DS 主體上,DS 沒有卡片元件(`../../patterns/header-canonical/header-canonical.spec.md`「何時不用」);自己寫的卡片照同一條規則手寫 —— 空狀態出現時卡片的底內距寫 0(例:`p-[var(--layout-space-loose)]` 再加 `pb-0`),空狀態底 → 卡片框 = 2 × `--layout-space-bottom`,跟 DS 主體一樣,不再疊卡片自己的內距。只改底那一邊;上、左右照常。範例 `Patterns/Item Anatomy`「列後面的三個位置」對話 / 通知面板搜不到時;量測 `scripts/gates/browser/header-first-gap-invariant.mjs`。

各條的出處與日期見本段最後「來由」。

**不寫的上下 class**(BL-357)【AI 推導:段首「值只住 DS」的落地】:
- **Empty 自己的 `className`**:不寫上下內距 / 外距(`p` `py` `pt` `pb` `m` `my` `mt` `mb`,值 0 除外;`my-auto` 也算;帶 `md:` 這類前綴一樣)、`gap` / `gap-y` / `space-y`(Empty 裡面的間距是「間距」段的固定值)、高度(`h` / `min-h` / `max-h`)、置中(`justify-center` `place-content-center` `self-center` `place-self-center`)。左右(`px` 等)照容器的左右規則可寫。
- **直接包住 Empty 的那個外層**(Empty 是它裡面的第一樣東西;例:`<div className="py-12"><Empty …/></div>`;條件式 `{cond && <Empty …/>}` / `{cond ? <Empty …/> : …}` 也算):不寫讓 Empty 上下置中的 class(上下排的 flex 的 `justify-center`、左右排的 flex / grid 的 `items-center`、`place-*-center`、`content-center`);這個外層若是自己寫的標籤(`<div>` / `<section>` 這類)、又沒有框(沒有 `border` / `shadow` / `ring`),也不寫上下內距 / 外距。有框的外層,左右內距是框自己的,照常寫;裡面只有空狀態時上下由 Empty 給(上方「每一列怎麼做到」區塊卡片那一條),上方還有別的內容時上內距照常寫、底那一邊的例外見上方自己寫的有框卡片那一條。
- **自己寫的、沒有框的標籤裡直接放 Empty,要傳 `placement`**(例:`<section><Empty …/></section>` → `<Empty placement="page" …/>`):不傳 = 上下 0,和上表不一樣。那個標籤宣告 `data-layout-body`(DS 的撐滿 / 貼內容層,由 `layoutSpace.css` 擺,同 DialogBody / SheetBody)不算。
- **寫在 `style={{…}}` 裡的也算**:Empty 自己、與上一條那種外層(自己寫的、沒有框的標籤)的 `padding` / `margin` 與 `…Top` / `…Bottom` / `…Block` / `…BlockStart` / `…BlockEnd`,值 0 除外(簡寫只看上下那兩格,`margin: '0 auto'` 不算)。
- 機械:`packages/design-system/ds-canonical/hooks/check_pattern_invariants.sh` C.8(寫入當下擋;DS 與產品同一支,DS 的 PR CI 由 `scripts/gates/static/hook-ci-replay-invariant.mjs` 對整棵樹重播)。判得到與判不到的寫法寫在該檔 C.8 段的註解;判不到的(例:Empty 經變數傳進容器、清單清空後換成 Empty 的那一格)照樣要照上表寫。真有理由不照表,在 Empty 標籤或外層標籤所在的行、或它的上一行寫 `@empty-placement-ok: <理由>`(例:FileViewer 舞台四邊 `p-8`)。

世界級(元件自己擺上下,不交給呼叫端;2026-12-08 讀回):shadcn/ui Empty 根節點自帶內距與撐滿置中([empty.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/empty.tsx)「flex min-w-0 flex-1 flex-col items-center justify-center gap-6 rounded-lg border-dashed p-6 text-center text-balance md:p-12」);PatternFly EmptyState 用參數撐滿容器([EmptyState.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/EmptyState/EmptyState.tsx)「Cause component to consume the available height of its container」)。

世界級(整頁靠上、容器裡置中):PatternFly([empty-state.md](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/empty-state/empty-state.md)「On a desktop, a full-page empty state should contain a 3xl spacer at the top」「Empty states inside a table, card, or wizard should always be horizontally and vertically centered on their background.」);eBay Playbook([empty states](https://playbook.ebay.com/design-system/patterns/empty-states)「The empty state content is vertically aligned to the top of the page.」);皆 2026-11-28 讀回。

### 為什麼預設靠上、上下兩邊都是畫出來的邊才置中

有框的那一塊上下兩邊都是畫出來的邊 —— 使用者看得出「這個框裡面是空的」,也看得出框的中間在哪。置中把 Empty 放在框的正中,看起來安定。

無框的那一塊少了畫出來的上邊或下邊 —— 置中的話 Empty 看起來不在中間:上緣是別的內容時看起來偏下;下緣是視窗底時,那一塊的高度跟著視窗變、空狀態跟著視窗上下跑,也跟左邊主內容區靠上的空狀態對不齊【AI 推導 2026-12-12】;完全沒有邊時不知道空的範圍有多大。靠上、上下各 2 × `--layout-space-bottom`(`placement="page"`)讓 Empty 有固定的位置,用留白本身說「這裡是空的」,取代框線的作用。

有框時框已說明範圍,一份結論留白(`--layout-space-bottom`,48)就夠;無框時留白要取代框線,所以兩份(2 × bottom,96)【AI 推導 2026-12-12:協調者的說法,user「照你建議」核准的是值】。

容器高度跟著內容走時沒有多出來的空間,置中和靠上是同一個畫面 —— 所以這種容器不分置中 / 靠上(判準第 1 條),上下各一份結論留白。

### 來由(變更紀錄;規則只看上面)

- **上下由 DS 擺、消費端不寫**(BL-357):user 2026-12-08「題外話，empty state下游在使用的時候，ai 很常常不顧原則，上下的間距看起來都跟我們 ssot不一樣」。
- **看空狀態取代的那一塊**:user 2026-12-09,原話在判準下面。
- **預設靠上、上下兩邊都是畫出來的邊才置中,視窗邊緣不算邊**:user 2026-12-12 問「是否應該改為空狀態預設都是靠上，然後我們再找出到底置中的情境和條件是什麼？」;對協調者的選項甲「規則改寫成『預設靠上(上下各 96);空狀態那一塊的上下兩邊都是畫出來的邊線時才置中』,視窗邊緣不算邊線。」答「基本上是甲的方向」。判準第 1 條(先看容器的高度)來自同一則的問句「但是表格的空狀態的高度是否也是空狀態自己撐出來的高度？⏎對話框或是卡片應該也是容器高度已經固定或撐滿才有條件垂直置中？」(⏎ = 原文換行),AI 查證程式後採用,不是 user 拍板的規則原文。
- **上下留白的值**(主內容區 96、跟著內容的對話框 48、卡片跟表格統一 48):user 2026-12-12「我覺得表格的部分應該沒有問題，但我想比較一下主內容區96和48的差別，給我圖看一下⏎⏎然後跟著內容的對話框看是要 48 還是 96,12小得太誇張了⏎跟著內容長高的卡片且又可能放這種空狀態的，通常應該是區塊卡片居多？⏎若是的話確實上下可以跟表格統一，因為整個表格框起來看起來也像是一種區塊卡片？所以可能是類似的視覺邏輯？」(⏎ = 原文換行),看過比較圖與建議值後答「照你建議」。「有框一份、無框兩份」的說法是 AI 推導。
- **靠上的空狀態下面也留 96**:user 2026-12-09 從兩個選項選「上下各 96（建議）」;主體的底內距歸 0 是【AI 推導】(layoutSpace 規則 4)。
- 其他條(AppShell 與設定對話框自動擺、`TabsContent` 不給上外距、「不寫的上下 class」)都是上面判準的落地【AI 推導】。

## 整頁狀態(404 / 403 / 載入失敗)

打開的那一頁不存在(404)、使用者沒有權限看(403)、或整頁都載入不出來(伺服器沒有回應、500、連線逾時)時,不另建元件,用 Empty 放在 AppShell 主內容區。出處:不建元件、Empty 用在整頁 = user 2026-11-26 在第六輪決策卡 C22 選 A,選項原文(逐字)「A:不建元件;Empty 可用在整頁 + AppShell 範例,狀態置中」(選項文字是 AI 寫的、意見欄空白);其中「狀態置中」已由 user 2026-11-28 的選擇取代(第 4 點)。載入失敗也用這一種、上面多一個圖示 = user 2026-12-24 看過三張圖(上方一條 Alert / 不帶圖示 / 帶圖示)選第三張:「圖一可以照另一種吧？但消費者要拿掉圖示或是更改圖示都可以自行決定吧？」。

**先分整頁還是一區**:這一頁的內容一樣都沒載入 → 整頁狀態;頁面其他內容還在、只有一區失敗 → 那一區放 `Alert` + 重試,其他內容留著(「何時不用」)【AI 推導】。

1. **位置**:AppShell 主內容區(`../AppShell/app-shell.spec.md`「Main slot」),導覽照常 —— 全域標頭、Menu、帳號入口都在,使用者可以直接去別的地方。
2. **標題是 h1**:傳 Empty 的 `title` + `titleAs="h1"`(同「A11y 預設」的 Title slot heading level);這是這一頁唯一的 h1。
3. **一定附動作**(同「禁止事項」整頁 Empty 但無 action):404 → 回首頁或上一頁;403 → 申請權限 / 聯絡擁有者(同「何時用」容器級無權限提示那一條的 request-access 規則);載入失敗 → 重新載入(重抓這一頁;還是失敗就留在同一個畫面)。
4. **靠上,照「垂直定位」那一張表「整頁 404 / 403 / 載入失敗」那一列**:主內容區裡空狀態那一塊沒有邊 → 靠上,上下 `calc(var(--layout-space-bottom) * 2)`(主內容區只放這一個 Empty 時由 DS 擺,不傳 `placement`)、左右 `loose` 寫在 Empty 的 `className`(主內容區 padding 0;`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1);視窗變高時位置不動。整頁讀取(Empty + 轉圈,`../CircularProgress/circular-progress.spec.md`)、整頁結果也站同一個位置(讀完換上別的狀態時不跳)。出處:user 2026-11-28 看過研究頁([狀態擺放研究](https://claude.ai/artifact/WptDhHVVvqXnBDAs26mGaY))後回覆「我覺得是照你建議的甲，因為原本ds就這樣定義」(甲 = 研究頁第 6 節「整頁貼上、有框置中」)。
5. **圖示**:載入失敗帶一個圖示(傳 Empty 的 `icon`,範例用 `ServerCrash`)。圖示是選填:產品可以不放、換成別的圖示,或傳自己的插圖(上面那則 user 原話)。404 / 403 目前不帶圖示,要不要帶尚未定。

【AI 推導 2026-11-26】範例另外照這一點做、等 user 看預覽:
- 主內容欄不放本頁標頭(那一頁不存在、看不到或沒載入,沒有本頁的標題與動作可放);範例用 `primary-header` 版面,側欄開關住在全域標頭裡,拿掉本頁標頭不影響導覽。

世界級:Atlassian EmptyState 把整頁與錯誤頁放進同一個空狀態元件([usage](https://atlassian.design/components/empty-state/usage)「An empty state can appear as a full screen message or within panels, tables, and other containers.」「Some error messages, such as not found errors, may also fit this component layout.」);Adobe Spectrum IllustratedMessage 同樣兼顧空狀態與錯誤頁([IllustratedMessage](https://react-spectrum.adobe.com/react-spectrum/IllustratedMessage.html)「An IllustratedMessage displays an illustration and a message, usually for an empty state or an error page.」,範例「Error 404: Page not found」「Error 403: Access not allowed」);皆 2026-11-26 讀回。

範例:AppShell 展示「整頁打不開 — 已刪除、沒有權限或載入失敗」(`../AppShell/app-shell.stories.tsx#FullPageNotFound`;組法 = 同檔 `FullPageState`:`<Empty titleAs="h1" icon title description action className="px-[var(--layout-space-loose)]" />`,直接當主內容區唯一的內容)。閘:`scripts/gates/browser/header-first-gap-invariant.mjs` 的 `appshell-full-page-404` / `appshell-full-page-403` / `appshell-full-page-500`(全域標頭底 → 狀態頂 = 2 × `--layout-space-bottom`、頁面唯一的 h1 = 狀態標題、有動作;載入失敗那一格另驗標題上方有圖示)。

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

**Title slot heading level**:預設標題那一格是 `<span>` + 視覺 typography(不是 heading)。需要 heading 語意時傳 `titleAs`(`h1`–`h6`):只換標籤、外觀不變(整頁 404 / 403 / 載入失敗 = `h1`,「整頁狀態」第 2 點;頁面區段 = `h2`)。不在外層另包 heading —— 外層一包,上下間距與標題 → 說明的距離就得手寫。世界級:PatternFly EmptyState `headingLevel`([EmptyState.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/EmptyState/EmptyState.tsx)「The heading level to use, default is h1」);名字同 DS Calendar `titleAs`(`../Calendar/calendar.spec.md`)。

**Icon slot**:LucideIcon 自動渲染 `aria-hidden="true"`(decorative);ReactElement(自帶 Avatar / Illustration)由 consumer 控制 `aria-hidden` / `alt`(若是 `<img>` 必傳 `alt=""` 表示 decorative)。

**Description 不需 live announcement**:Empty 本身是「靜態空狀態提示」(進入時就空),不是「動態變化結果」。動態變化(filter / search 結果切換)由 consumer 在容器層加 `aria-live`,不在 Empty 內。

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
| DataTable | `emptyState`(字串或節點)放進跨全欄的一格,格裡 `flex items-center justify-center py-[var(--layout-space-bottom)]` 包 Empty(空狀態自己撐出高度;`../DataTable/data-table.tsx` `renderBodyRows`) | DataTable 自己的格(消費端不傳 `placement`) |
| AgentPanel 新對話(範例輔助檔 `stories-helpers/scene/agent-demo.tsx` 的 `DemoConversation`;DS 元件本身沒有空狀態容器) | `<ScrollArea fillX fillY className="min-h-0 flex-1">` 裡直接放 `<Empty placement="framed" className="px-[var(--layout-space-loose)]" icon={<AgentLogo state="attract" size={48} />} title description />`(在標頭與輸入框之間的可用範圍正中,放不下整區捲動) | Empty:`placement="framed"` 置中、`className` 只給左右 —— 垂直置中的狀態不套 layoutSpace 規則 2 / 4 的上下距離(user 2026-11-14 在 A5 成品頁的留言 ②,逐字住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2「適用範圍與量法三點」(3);面板算有框、左右為什麼留著【AI 推導】住 `../AgentPanel/agent-panel.spec.md`「附:空狀態」) |
| AppShell 整頁 404 / 403 / 載入失敗(範例 `../AppShell/app-shell.stories.tsx#FullPageState`) | 主內容區裡直接放 `<Empty titleAs="h1" icon title description action className="px-[var(--layout-space-loose)]" />`,不傳 `placement`(見「整頁狀態」第 2、4、5 點) | `layoutSpace.css`「其他 DS 容器」給上下 2 × `--layout-space-bottom`、Empty 的 `className` 給左右 `--layout-space-loose` |
| AppShell 看板搜尋 / 篩選無結果(`../AppShell/_board-view.tsx`) | `<Empty placement="page" icon description … />`(看板沒有外框) | Empty:`placement="page"` |
| 範例裡沒有內容的頁與分頁(`../AppShell/app-shell.stories.tsx#BoardPageNote`) | 主內容區或主內容區直接放的 `TabsContent` 裡只放 `<Empty icon description className="px-[var(--layout-space-loose)]" />`,不傳 `placement` | `layoutSpace.css`「其他 DS 容器」給上下、`TabsContent` 不給上外距(範例本來就寫 `mt-0`) |
| FileViewer 不支援的檔案、圖片載入失敗(`../FileViewer/file-viewer.tsx#FileNotice`) | 舞台的捲動區裡直接放 `<Empty placement="framed" className="p-8" … />`(有框置中;`p-8` 四邊同值,帶 `@empty-placement-ok` 理由) | Empty |
| SelectMenu | **不再消費 Empty**(2026-09-08):選單訊息列走 `MenuItem message`,由 `CommandEmpty` own(`../SelectMenu/select-menu.spec.md`「Empty state」);spinner-only loading 走 `CommandLoading` 訊息列(列圖示尺寸轉圈) | —(無 Empty) |
| Select / Combobox / PeoplePicker | 透過 SelectMenu → 同上,不消費 Empty | — |

## 禁止事項

- ❌ 把 Empty 拿來當 spinner-only loading host — Empty 是「確定沒有」語意;loading 用 `<Skeleton>`，或用具 accessible name 的 `role="status"` wrapper 包 `<CircularProgress>`。只有一句話說明在載入什麼時才可在 Empty 內含進度視覺（例：「正在載入訂單…」）
- ❌ 把 Empty 拿來顯示 error state(只有 description)— error 需明確 action(重試 / 報告 / 聯絡支援):頁面裡的一區用 `<Alert>` + 重試 button,整頁都載入不出來才用 Empty 加動作(「整頁狀態」)
- ❌ Empty title / description 文案太抽象(「Nothing here」「No data」)— 應描述「缺什麼資料」+「為什麼空」+「下一步動作」，讓空狀態本身可以指引恢復路徑
- ❌ Action button 用 destructive variant — Empty 是引導 onboarding 心境,destructive 視覺敵意衝突
- ❌ 整頁 Empty 但無 action(畫面上已經有同一顆的不算,見「Slots」的 Action)— user 困惑「我該做什麼」;若該頁本質無 action(等待後台 invite),改用 `Alert` 解釋

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

Empty 是 **pure layout primitive**(排列 icon / title / description / action 成居中垂直堆疊),不是 variant-driven 元件,也無互動狀態:

- **無 ColorMatrix**:Empty 自身不帶任何色彩,bg transparent,text color 全部走 semantic token(`text-foreground` title / `text-fg-secondary` description-with-title / `text-fg-muted` 孤身 description / `text-fg-disabled` disabled context)。Avatar icon 的色彩由 consumer 透過 `<Avatar color="...">` 決定,非 Empty 層級 variant。
- **無 SizeMatrix**:Empty 無 `size` prop;外面的上下由 `placement` 或容器擺(Table 由 DataTable 的空狀態格,上下各 `--layout-space-bottom`;無框 `placement="page"`;有框 `placement="framed"`,見「垂直定位」),固定間距不隨 density 變(展示性元件,見本 spec「間距」段)。
- **無 StateBehavior**:Empty 是非互動展示元件,無 hover / focus / active / selected 互動狀態。CTA button 的互動狀態屬 Button 層級,不屬 Empty。**唯一例外是 disabled context state**(`disabled?: boolean` prop):非互動狀態,但元件支援——disabled 時 title / description 轉 `text-fg-disabled`、icon glyph 轉 fg-disabled(供 FileUpload disabled 等情境消費),預設 false —— 停用是外層容器傳進來的情境狀態,Empty 自己沒有理由預設停用【AI 推導 2026-11-16:原文只寫了相容,這句是讀用法推出來的】。

**Inspector**:提供互動切換式 Inspector(右側 Controls 面板切換 icon / title / description / action),讓 consumer 即時查看 Empty 在不同 slot 組合下的呈現——slot 組合(description only → full)是 Empty 唯一的關鍵決策。

對應 anatomy story:`Overview` + `Inspector`(互動切換)+ `Accessibility` + 元件特有 `ScenarioMatrix`(上下位置)。

---

## 相關

- `../Avatar/avatar.tsx` — Icon 渲染實作
- `../AppShell/app-shell.spec.md` — 整頁 404 / 403 / 載入失敗的位置(主內容區;見本檔「整頁狀態」)
- `../CircularProgress/circular-progress.spec.md` — Loading 狀態(非「空」而是「還沒來」;spinner-only loading 用具 accessible name 的 `role="status"` host)
- `../Alert/alert.spec.md` — Error 狀態（非中性空，是需處理的問題）
- `../FileUpload/file-upload.spec.md` — **本元件 consumer**:FileUpload 預設 children 直接渲染 `<Empty icon={Upload} title description />`,共用 icon+title+desc SSOT
- `../../tokens/typography/typography.spec.md` — Typography tier
- `../../tokens/layoutSpace/layoutSpace.spec.md` — Layout-space token
- `../../patterns/element-anatomy/item-anatomy.spec.md` — label → desc gap(token `--item-gap-label-desc-reading-lg` / primitive `<ItemContent>`)
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/empty.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `carousel.spec.md`
- `circular-progress.spec.md`
- `file-upload.spec.md`
- `file-viewer.spec.md`
- `people-picker.spec.md`
- `select-menu.spec.md`
- `skeleton.spec.md`
- `tree-view.spec.md`
