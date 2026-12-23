# empty.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Empty/empty.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 垂直定位的變更紀錄與來源總帳(2026-11-27 – 2026-12-12)

規則留在 `empty.spec.md`「垂直定位(DS 擺,消費端不寫上下 class)」。

**判準**(2026-12-09 user 定「看空狀態取代的那一塊」;2026-12-12 user 定方向「預設靠上,上下兩邊都是畫出來的邊才置中」,同日再定上下留白的值;各次的原話與來源總帳在本段最後「來由」):

- **2026-11-27**(產品 canary 回報 H10):對話框 / 側滑面板的主體只放一個 Empty 時自動置中【AI 推導:既有規則的落地】。
- **2026-11-28**:「放得下置中,放不下整區捲動」【AI 推導:同 DialogBody 的最小高度 + 整區捲動;起因 = 研究頁第 2 節「內容量」表那一列與 AI 面板 1440×220 實測兩頭溢出,user 2026-11-28 追問(問句,逐字節錄)「難道不是在正確的地方設定最小高度然後視窗過小可以捲動？」】。
- **2026-12-01**(BL-151):同一條也認兩種設定對話框(標頭內含分頁、左導覽 + 右內容)【AI 推導:既有規則的落地】。
- **2026-12-08**(BL-357):起因 = user 2026-12-08 在 0.1.0-beta.162 對話裡回報(逐字)「題外話，empty state下游在使用的時候，ai 很常常不顧原則，上下的間距看起來都跟我們 ssot不一樣」,並補充(逐字)「補充一下，我講得不是 workspace是其他地方」。修前本段標題是「Consumer 容器的責任」,值只寫在本段散文裡,各處照散文各寫一份:有框的容器寫「`flex items-center justify-center min-h-[...]`」(最小高度沒有給值)、無框的容器手寫 `py-[calc(var(--layout-space-bottom)*2)]`、自己置中的捲動區手寫一層 `flex min-h-full flex-col items-center justify-center` 包 Empty。收進 `placement` 與寫入檢查(「不寫的上下 class」)是【AI 推導 2026-12-08:既有規則的落地,值不變】。
- **2026-12-12**(BL-392,0.1.0-beta.162):AppShell 主內容區、主內容區直接放的分頁內容(頁首分頁的 `TabsContent`)、AppShell 右側面板只放一個 Empty 時也由 DS 擺,不傳 `placement`。依據 = BL-357 建議原句「有框 / 無框兩種擺法由 DS 自動處理(比照 layoutSpace.css 對 DialogBody / SheetBody「只放一個 Empty」的做法,延伸到 AppShell 主內容區、Card、Tabs 內容、側板等;做不到自動的才開 prop…),消費端不必寫任何上下 class」【AI 推導:這句是協調者寫在 BL-357 的建議,不是 user 原話;user 2026-12-12「這版做」(協調者轉述)核准的是本版做這一項,不是這句的內容】。三處的位置照上表判準(主內容區、分頁內容無框 → 靠上;右側面板有框 → 置中),值與 `placement` 同一組【AI 推導:判準的落地】;`TabsContent` 只放 Empty 時不給上外距是 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md` 規則 4 的落地【AI 推導】。Card:DS 沒有卡片元件,上表卡片那一列本來就不傳 `placement`(卡片貼著內容,置中 = 卡片自己的內距),不另做。有傳 `placement` 的照舊(Empty 與 `TabsContent` 的上外距都不變)。同日規格核對發現第一版的分頁內容那一條不分容器 —— 自己寫的有框卡片裡的分頁也被擺成無框(上下 96 / 96、上外距 0),與判準和卡片那一列相反;改成只套在主內容區直接放的分頁面板(DS 判得出沒有框),其他地方的分頁內容照修前(沒有外框的傳 `placement="page"`、有框的卡片照卡片那一列),修前舊列「頁面區段、整頁 404 / 403、沒有外框的分頁內容、看板搜尋無結果」的「沒有外框的」放回;`TabsContent` 不給上外距也只在 DS 自動擺的兩處、Empty 沒傳 `placement` 時【AI 推導:判準的落地】。
- **2026-12-12**(0.1.0-beta.162,同日第二次):判準改成上面的兩條 —— 先看容器高度;高度固定或撐滿時,上下兩邊都是畫出來的邊才置中,其他靠上,視窗邊緣不算邊。起因 = user 看 AppShell 右側面板「右側面板還沒選議題」的畫面,原話(逐字,兩段):「為何我覺得這個空狀態不是置中擺放？如果是其左側主內容區的body區塊的空狀態其實也不是置中吧？那為何右側欄就會變成置中？」「是否應該改為空狀態預設都是靠上，然後我們再找出到底置中的情境和條件是什麼？」協調者提的選項甲(原文):「規則改寫成『預設靠上(上下各 96);空狀態那一塊的上下兩邊都是畫出來的邊線時才置中』,視窗邊緣不算邊線。」user 回覆(逐字,兩段):「基本上是甲的方向」「但是表格的空狀態的高度是否也是空狀態自己撐出來的高度？⏎對話框或是卡片應該也是容器高度已經固定或撐滿才有條件垂直置中？」(⏎ = 原文換行)。**來源總帳**:user 方向核准 =「基本上是甲的方向」;置中須容器固定或撐滿 = user 問句,AI 查證程式後採用(表格只有 `maxHeight` 上限、卡片高度跟內容;對話框分 `fill`(預設,撐滿)與 `hug`(跟內容),`packages/design-system/src/components/Dialog/dialog.tsx` `height`)—— 判準第 1 條不是 user 拍板的規則原文。落地:AppShell 右側面板由同日 BL-392 第一版的置中改靠上、沒有底部列的側滑面板改靠上(`packages/design-system/src/tokens/layoutSpace/layoutSpace.css`「側滑面板沒有底部列」「其他 DS 容器」),`fill` 對話框、有底部列的側滑面板、`placement="framed"` 照舊置中;表格、`hug` 對話框、卡片的「位置」欄改寫成「自己撐出高度、上下等距」,寫法與畫面不變【AI 推導:判準的落地】。
- **2026-12-12**(0.1.0-beta.162,同日第三次):上下留白的值由 user 定。user 原話(逐字):「我覺得表格的部分應該沒有問題，但我想比較一下主內容區96和48的差別，給我圖看一下⏎⏎然後跟著內容的對話框看是要 48 還是 96,12小得太誇張了⏎跟著內容長高的卡片且又可能放這種空狀態的，通常應該是區塊卡片居多？⏎若是的話確實上下可以跟表格統一，因為整個表格框起來看起來也像是一種區塊卡片？所以可能是類似的視覺邏輯？」(⏎ = 原文換行);看過比較圖(主內容區 96 / 48、跟著內容的對話框 12 / 48 / 96)與協調者的建議(跟著內容的對話框 48、主內容區維持 96、卡片跟表格統一 48)後回(逐字)「照你建議」。**來源總帳**:三個值 = user「照你建議」核准協調者的建議;「卡片跟表格同一套視覺邏輯」= user 問句,協調者建議採用;「為什麼」段「有框一份、無框兩份」= 協調者的說法,【AI 推導】寫成理由。落地【AI 推導:值的落地】:表格空狀態格 `py-12` 改接 `--layout-space-bottom`(畫面不變);`hug` 對話框主體只有空狀態 → 主體上下由 tight(12 / 16)改各 48(`packages/design-system/src/components/Dialog/dialog.tsx` `data-dialog-height` + `packages/design-system/src/tokens/layoutSpace/layoutSpace.css`「跟著內容高的對話框」);`placement="framed"` 帶上「上下至少各 bottom」(撐滿 / 定高的區域放得下時畫面不變),區塊卡片改傳它(修前卡片照常寫自己的內距、Empty 不傳,範例「權限不足」上下 32 → 48);FileViewer 舞台 `p-8` 改 `px-8`、上下由 `framed` 給。**同日規格核對兩條必修**【AI 推導:判準的落地】:(1) 第一版的「上下至少各 bottom」用上下內距做,撐滿的區域變矮時不再置中(AgentPanel 新對話 1280×300:修前上下 26.5 / 26.5,第一版上 48、下 5、可捲),違反判準第 2 條「上下兩邊都是畫出來的邊 → 置中」→ 改成上下兩段以 bottom 為基準、可伸縮的留白:跟著內容高的卡片仍各 48,撐滿 / 定高的區域與修前相同(置中、不因留白溢出);FileViewer 回到四邊 `p-8`。(2) AppShell 右側面板帶底部區(`footer`,BL-147)時下緣是底部區的上框線 → 上下兩邊都是畫出來的邊,第一版一律靠上與判準相反 → 比照有底部列的側滑面板改置中;沒有底部區的照舊靠上。量測 `scripts/gates/browser/header-first-gap-invariant.mjs` 的 `agentpanel-new-conversation-short`、`appshell-aside-empty-with-footer` 兩格(修前紅、修後綠)。
- **2026-12-09**:判準由 user 定(原話在判準下面)。之前本段只看「容器有沒有外框」;表裡各列的值與既有畫面都不變,變的是「有框」「無框」看的對象(容器 → 空狀態那一塊)。
- **2026-12-09**:卡片那一列 —— 2026-12-08 BL-357 實作時列為待 user;user 看過選項後表示沒有意見,協調者照建議的這一個定,結論和判準推出來的相同(「每一列怎麼做到」卡片那一條)。
- **2026-12-09**:靠上的空狀態下面留多少由 user 定 —— 兩個選項(上下各 96 / 上 96、下 48)裡選了「上下各 96（建議）」;「主體的底內距歸 0」是照 layoutSpace 規則 4 落地的做法【AI 推導 2026-12-09】。
- **2026-12-09**:「不寫的上下 class」補兩條 —— 自己寫的、沒有框的標籤裡直接放 Empty 要傳 `placement`(BL-357 規格核對建議 S1 甲;協調者決定 0.1.0-beta.162 一起補)【AI 推導:段首「值只住 DS」的落地】;寫在 `style={{…}}` 裡的也算(規格核對建議 S3)。
- **2026-12-09**:原本的兩張表(「放在哪就怎麼寫」七列、有框 / 無框兩列的「容器類型」表)合成上面那一張;第二張表裡的做法搬到「每一列怎麼做到」,沿革搬到這裡。別處寫的「有框那一列」「無框那一列」= 那一張表管上下兩邊的那一欄寫有框 / 無框的那幾列,加上「每一列怎麼做到」對應的條目。

## 卡片與空狀態各自帶上下內距的外部做法(2026-12-10)

規則留在 `empty.spec.md`「垂直定位(DS 擺,消費端不寫上下 class)」。

外部做法(2026-12-10 讀原始碼):卡片與空狀態各自帶上下內距、疊在一起不扣 —— PatternFly 空狀態上下各 `spacer--xl`、卡片主體底 `spacer--lg`(https://github.com/patternfly/patternfly/blob/main/src/patternfly/components/EmptyState/empty-state.scss 、https://github.com/patternfly/patternfly/blob/main/src/patternfly/components/Card/card.scss );Polaris 空狀態 `paddingBlockEnd="1600"`、卡片 `padding` 400(https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/EmptyState/EmptyState.tsx 、https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Card/Card.tsx );shadcn 卡片 `py-6`(https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/card.tsx );本 DS 照自己的規則 4 不疊

## 整頁 404 / 403 的改寫經過與來源更正

規則留在 `empty.spec.md`「整頁狀態(404 / 403)」。

2026-12-08(BL-357)前的寫法是不傳 `title`、在外層自包 `<h1>` —— 外層一包,上下內距與標題 → 說明的距離都得手寫,畫面相同。

4. **靠上,照「垂直定位」那一張表「整頁 404 / 403」那一列**:主內容區裡空狀態那一塊沒有邊 → 靠上,上下 `calc(var(--layout-space-bottom) * 2)`(主內容區只放這一個 Empty 時由 DS 擺、不傳 `placement`,2026-12-12 BL-392;之前寫 `placement="page"`,值相同)、左右 `loose` 寫在 Empty 的 `className`(主內容區 padding 0;`packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md` 規則 1);1440×900 時狀態頂 = 全域標頭底 48 + 96 = 144,視窗變高位置不動。整頁讀取(Empty + 轉圈,`packages/design-system/src/components/CircularProgress/circular-progress.spec.md`)、整頁 500、整頁結果之後也站同一個位置(讀完換上別的狀態時不跳)。出處:user 2026-11-28 在 0.1.0-beta.153 協調對話裡看過研究頁([狀態擺放研究](https://claude.ai/artifact/WptDhHVVvqXnBDAs26mGaY))後回覆(逐字節錄)「我覺得是照你建議的甲，因為原本ds就這樣定義」—— 甲 = 研究頁第 6 節「整頁貼上、有框置中」(回到上方「垂直定位」的兩分);同一則後段是三個追問研究的問句,不是另一個決定。取代 C22 選項裡的「狀態置中」(2026-11-26 起整頁曾在主內容區正中)。

- h1 的外觀 = Empty 標題那一格(「Typography」Title:body-lg + medium / foreground),h1 → 說明的距離 = Empty 標題 → 說明的同一個 token(`--item-gap-label-desc-reading-lg`)—— 2026-12-08 起 h1 就是 Empty 的標題那一格(`titleAs`),兩者自然相同。

- 不放圖示:要不要圖示、圖示怎麼放,尚未定,範例不放。2026-12-08 前不放的理由是「標題拿到外層後圖示會排到標題下面,順序顛倒」;改用 `titleAs` 後順序不再顛倒,這一條只剩「尚未定」。

**來源說明(2026-11-26 更正)**:2026-11-26 前empty.spec.md寫「整頁級別的 404 / 無權限 → 專屬錯誤頁面」,並在「何時用」容器級那一行寫「整頁級 403 / 404 仍禁用」。DS 從來沒有「專屬錯誤頁面」這個東西。整頁那句最早在 2026-04-18 的 commit 02f4141b 由 AI 寫入(commit 訊息「新增 何時不用 table(Skeleton loading / Alert error / 專屬 404 / …)」),沒有 user 原話;容器級那一行標的「2026-07-04 Q7 拍板」只涵蓋容器級(Q7 題目只問容器級可否用 Empty),「整頁級仍禁用」是 2026-07-05 commit 7e69aad7 一起寫進來的 AI 建議文字,不是拍板內容。之前的判讀把整頁禁令說成 2026-07-04 拍板,是誤植。

## 容器級無權限提示的出處

規則留在 `empty.spec.md`「何時用」。

（2026-07-04 Q7 原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269）

## 標題 heading 改用 `titleAs` 前的寫法

規則留在 `empty.spec.md`「A11y 預設」。

2026-12-08(BL-357)前的寫法是在外層自包 `<h2>{title}</h2>` + 不傳 title —— 外層一包,上下間距與標題 → 說明的距離就得手寫,也是下游上下間距漂的來源之一,改成元件參數。
