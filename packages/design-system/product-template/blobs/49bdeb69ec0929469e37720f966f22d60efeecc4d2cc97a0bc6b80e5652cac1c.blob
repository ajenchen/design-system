# 研究、選題、故事、段落表與旁白

第一個關卡要交的東西是文字，加上 2–3 個風格方向的定格，負責人五分鐘就能看完。方向（故事和風格）在這裡改，比片子做完才改便宜幾十倍。

## 0. 研究與選題（交出去之前，自己先做完）

**故事要從觀眾的痛點選，不要從 repo 的示範情境抄。** repo 裡的 demo 資料和 stories，常常是為了展示功能而寫的：情境可能太專業、太零碎、沒有代價，或是只展示得到其中一個產品。它們是素材，不是劇本。

### 先讀

1. 產品 repo 的 `docs/film/product-facts.md`：這個 repo 已經定案的事，包括產品名稱、觀眾、已經認可的成片。還沒有這份檔案，就照 `references/product-facts-template.md` 建一份，交給 repo 擁有者確認。
2. 已經拍過的片子（`docs/film/` 底下）：新片不要重拍同一個故事。

### 產品檔案（放在 `notes/product.md`，盡量精簡，每一點附上依據的檔案路徑）

**產品檔案寫完才選故事**：任何產品（一個 app、一組相連的產品、一個工具或一項能力）都先做這一步；第一關的提案用一句話指向它。

| 項目 | 從哪裡找 |
|---|---|
| 有哪些產品、各自的主要功能 | `apps/`、路由、導覽列，實際把產品跑起來點過一遍 |
| 功能之間（多個產品時，產品之間）怎麼串（例：聊天裡的一句話 → 任務 → 行事曆；一份草稿 → 審閱 → 發布） | 程式裡跨功能、跨產品的連結，AI agent 的工具清單 |
| 互動方式（hover 卡片、右鍵選單、快捷鍵、拖曳、AI 流程） | 元件規格（`*.spec.md`）、stories、docs |
| 只有這個產品做得到的事（賣點的候選） | 跟同類產品比，哪一步別人要切換三個工具才做得到 |
| 誰在用、在什麼情境下用 | README、docs、產品文件、demo 資料裡的角色 |
| 畫面上看得到的錯 | 把產品跑起來點過一遍時就記下：功能錯、跑版、爆版（文字溢出或被截、元件重疊、被容器或取景裁切、空白或破圖、主控台錯誤）。怎麼處理見 capture.md「產品的錯」 |
| 簡報之前，一定要在實機確認的事 | 例如：在目標的輸出尺寸下（16:9 的 1920 寬，或 9:16 直式），面板是並排還是浮層；你打算用的互動確實存在，而且長得跟預期一樣；示範資料裡有你要的東西。這些都會決定能不能一個鏡頭拍完。來不及確認的，在簡報裡標「待實機確認」 |
| 現有的 demo 資料講的是什麼情境 | 只當參考。依據的檔案寫在 `docs/film/product-facts.md`「示範內容的依據」：它通常是所有 app 示範內容的唯一依據，為了讓每個 app 都用得到而寫，不是為了影片而寫 |

### 候選故事和評分

先寫 3–5 個候選，每個用一句話說明：主角、處境、轉折。再用下表給每一項打 1–5 分。

評分的刻度：
- 1 分：做不到
- 3 分：勉強
- 5 分：一眼就成立

| 評分項目 | 權重 | 問的問題 |
|---|---|---|
| 痛點強度 | ×2 | 觀眾一聽就有感嗎？有具體的代價嗎？ |
| 60 秒看得懂 | ×2 | 不需要背景知識，第一次看就懂嗎？ |
| 普遍性 | ×1 | 觀眾裡，多數人都經歷過嗎？會不會太冷門、太專業？ |
| 賣點 | ×1 | 轉折是不是只有這個產品做得到的那一步？ |
| 故事用到的部分串成同一件事 | ×1 | 故事用到的功能（多個產品時，是各個產品），是不是同一件事的不同階段？**只用故事需要的部分**，不是把產品做得到的事都塞進來，塞滿就會變成「硬要」。單一產品的片：同一個任務從頭做到尾的幾步；多個產品的片：同一件事經過的幾個產品（通常 3–4 個） |
| 拍得出來 | ×1 | 5：產品現在就做得到。3：要在副本裡照原本的設計補接線。1：要發明產品沒有的功能，或者要違反負責人刻意的決定（見 capture.md「產品還沒接上的線」） |
| 情緒弧線 | ×1 | 有沒有從「緊」到「鬆」的轉變，讓畫面和配樂可以跟著轉（例：暗轉亮、小調轉大調、雜亂轉整齊；用哪一種由第 6 節的風格決定）？ |
| 跟既有成片不重複 | ×1 | 跟已經認可的片子同骨架，給 1 分 |

- 痛點強度和看得懂各乘 2，因為這是負責人排在第一位的要求。
- 選加權總分最高的那一個。
- 平手時，依序比「痛點強度」「60 秒看得懂」「跟既有成片不重複」。
- 在簡報裡寫出它勝出的理由，並列出另外兩個候選各一句話。負責人想換方向時，可以直接挑。
- 這個關卡**只問一件事：故事方向**。
  - 觀眾、旁白這類 `docs/film/product-facts.md` 已經定好的事，不要再問。
  - 品牌（名稱、logo、tagline）用預設值，在簡報裡寫出來；拍片的人想換，自己會說。
  - 風格給 2–3 個差異大的方向、各附定格，寫出你建議哪一個；他沒說要換，就用你建議的（做法見第 6 節）。
- 選定之後，故事需要的人物、對話、任務、數字，都在副本裡補資料。名字和內容要像真的工作。

**第一支認可成片的例子**：那個 repo 的 demo 資料剛好有一段專案群組對話，被拿來用了，結果也被認可。但這是運氣好。下次要先跑過上面的評分；如果 demo 情境在「普遍性」或「60 秒看得懂」拿到低分，就換掉它。

## 1. 創意簡報（半頁）

| 欄位 | 寫什麼 | 防止什麼 |
|---|---|---|
| 品牌（名稱、logo、tagline） | 依序看：拍片的人這次指定的 → `docs/film/product-facts.md` 的預設 → 產品對外的文件 → repo 裡的字串。前面的跟後面的不一樣時，用前面的。簡報裡寫出這次用的是哪一組，但不要當成問題去問。另外列出名稱容易寫錯的變體 | 名字寫錯。例：repo 的程式用內部代號，影片卻要用對外名稱 |
| 觀眾 | 先看 `docs/film/product-facts.md`；沒寫的話，自己判斷一個，寫進簡報並說明理由。觀眾會直接影響「普遍性」和「60 秒看得懂」的分數 | 用外部市場的標準，去評一支內部影片 |
| 觀眾的處境 | 他們每天卡在哪裡 | 講給「所有人」聽，結果誰都沒被打中 |
| 痛點 | 一個具體、有數字的處境，主角是一個人 | 抽象的痛點（「溝通很亂」） |
| 代價 | 不解決會發生什麼事，要具體 | 觀眾覺得「那又怎樣」 |
| 賣點 | 只有這個產品做得到的那一步，放在轉折 | 解脫段只是一般的功能展示 |
| 收尾 tagline | 短、講好處、呼應開頭的痛點 | slogan 只是在描述功能流程 |
| 風格方向 | 2–3 個差異大的方向，各附定格、一句理由和一句參考；其中一個以產品本身的風格、調性與配色為出發；寫出你建議哪一個（做法見第 6 節） | 只給一個方向、幾個方向大同小異、簡報風、或空泛的「有質感」 |

**故事要用產品真正做得到的方式往前走**，例如 hover 會出現名片、名片上有聊天按鈕、AI 可以直接建立任務；這些都要在第 0 節的產品檔案裡先查清楚。「這個做不到」要在讀過規格之後才能下結論：規格、示範、邏輯和 pattern 通常都已經在那裡了。

## 2. 結構

**目的**：觀眾在開頭幾秒認出自己的處境；看到只有這個產品做得到的那一步；最後**在畫面上看到開頭的問題被解決**。一支片只講一件事。

依據（各家自己的文件，逐字引文）：
- 開頭就抓住注意力、產品從頭就出場：Google 的 ABCD "Hook and sustain attention with an immersive story." / "Introduce your brand or product from the start and maintain that presence."（https://business.google.com/us/resources/articles/abcds-of-effective-video-ads/ ）；Google Play 的預覽影片 "Show the actual in-app or in-game experience, focusing on the core features and content as early as possible within the first 10 seconds of the video."（https://support.google.com/googleplay/android-developer/answer/9866151 ）。
- 一支只講一件事：Google Ads "Avoid doing too much in your ad. Keep messaging and language focused and simple."（https://support.google.com/google-ads/answer/14783551?hl=en ）。
- 一個連貫、帶人走過產品的故事：Apple 的 App Store 預覽影片 "Tell a cohesive story that takes people through your app"（https://developer.apple.com/app-store/app-previews/ ；原文接著講一組預覽之間的分工：第一支總覽，後面幾支各講一個內容或功能）。
- 問題 → 怎麼解 → 收尾：Wistia 的說明影片 "identify who the core customer is and the problem your product can solve for them" → "Walk through how your product solves the problem step-by-step" → "bring your explainer video home with a clear and straightforward ending"（https://wistia.com/blog/explainer-videos ）。
- 收尾畫出問題解決之後的樣子（這兩家講的是簡報和一般故事，不是影片；套到影片的收尾是本技能的延伸，影片類的直接依據是上一條 Wistia 的 "clear and straightforward ending"）：Duarte "The end of your talk needs to end with a "new bliss,"" / "This is your picture of the world with your idea adopted."（https://www.duarte.com/blog/move-presentation-audience-with-story-techniques-in-presentations/ ）；Story Spine 的最後一句 "ever since then"（創作者 Kenn Adams 的訪問，https://www.wunc.org/2026-06-23/meet-the-creator-of-the-story-spine-an-8-sentence-tool-to-create-and-analyze-stories ）。

預設用「痛點 → 代價 → 轉折 → 解脫」：一位主角，一個情境，故事用到的部分串成同一件事。它是上面目的的一種寫法，不是唯一的寫法。

同一個目的，換一種產品就有不同的樣子（下表是各家發表新產品時官方的敘事，只當例子，不是影片的剪法）：

| 產品類型 | 主角是什麼 | 例子 |
|---|---|---|
| 單一產品、一個任務 | 一個人把一件事從頭做到尾，轉折是產品替他做掉的那一步 | GitHub Copilot：寫程式的當下 "suggesting whole lines or entire functions"（https://blog.github.com/news-insights/product-news/introducing-github-copilot-ai-pair-programmer/ ） |
| 平台、多個相連的產品 | 同一件事經過的幾個產品 | Microsoft 365 Copilot：先各 app 一個動作（Outlook "clear your inbox in minutes, not hours"），再用一條跨 app 的主線串起來 "Business Chat works across the LLM, the Microsoft 365 apps, and your data"（https://blogs.microsoft.com/blog/2023/03/16/introducing-microsoft-365-copilot-your-copilot-for-work/ ）；引擎內建的範例故事也是這一型 |
| 創作工具 | 同一個作品的之前與之後 | Adobe Photoshop 的生成式填色 "add, extend, or remove content from your images non-destructively"（https://blog.adobe.com/en/publish/2023/05/23/future-of-photoshop-powered-by-adobe-firefly ） |
| 能力或規模 | 一個具體、量得到的大素材 | Gemini 1.5 "when given the 402-page transcripts from Apollo 11's mission to the moon"（https://blog.google/technology/ai/google-gemini-next-generation-model-february-2024/ ） |
| 擴增實境（AR）app：開場先交代觀眾需要先知道的事 | 開頭幾秒先讓觀眾分得出什麼是虛擬、什麼是真的 | Apple 給 AR app 的預覽 "To help people distinguish what's virtual from what's real, particularly when a virtual object is designed to look real, use the first few seconds of your app preview to show the object being placed into a user's surrounding or being manipulated."（https://developer.apple.com/app-store/app-previews/ ） |

範例故事的每一段（引擎內建：虛構的 Acme 團隊上線前的一句承諾；平台型，只當格式參考）：

| 段落 | 目的 | 範例 |
|---|---|---|
| 鉤子（約 2 秒） | 一句話讓人進入情境 | 「上線倒數 21 天」大字 |
| 痛點 | 讓觀眾認出自己 | 每天上百則訊息湧入 |
| 代價 | 讓觀眾在乎 | PM 說，支付 SDK 的資安審查要是排不上，上線就會延期 |
| 承諾被淹沒 | 痛點的高潮 | 你回「我來跟資安確認審查日期」，這句話隨即被上百則通知蓋過 |
| 轉折（賣點） | 只有這個產品做得到的那一步 | 畫面轉亮，你問 AI「還有什麼在等我？」，AI 把那句承諾找回來 |
| 解脫 | 一個動作就解決 | 一個選擇就變成任務、設好期限，任務自動排進行事曆 |
| 收尾 | 畫面上看到開頭的痛點被解決，接 Logo | 被淹沒的那句承諾成了行事曆上的一格；Chat → AI → Tasks → Calendar 是同一條流程；「Acme，一件都不漏。」／ "Nothing slips." |

其他結構（「一天之中」、「之前／之後」）也可以用，但只有在它比預設結構更能打中痛點時才換，而且要在簡報裡說明為什麼換。

## 3. 給負責人的提案（第一關）

**提案只放負責人做決定需要的東西，一頁以內，兩分鐘看得完。** 研究、評分、逐句檢查都放在 `notes/`，提案裡用一句話指過去就好。

格式：

```
# 宣傳片提案：<故事名>

**要你決定：故事用這個方向嗎？** 我建議用。想換的話，回 B 或 C 就好。

## 故事
<三到四句：誰、遇到什麼事、不解決會怎樣、產品怎麼幫他。>

## 另外兩個方向
- B <名稱>：<一句話>
- C <名稱>：<一句話>

## 怎麼拍（約 N 秒）
| 時間 | 畫面 | 旁白 |
|---|---|---|

## 風格（我建議 <編號>；想換的話，回編號就好）
| 方向 | 看起來是什麼樣子、為什麼適合這個產品和這個故事 | 定格 |
|---|---|---|
| 1 <名稱>（從產品本身的風格出發） | <一句> | <這個方向的一列定格> |
| 2 <名稱> | <一句> | <一列定格> |
| 3 <名稱>（可以只給兩個） | <一句> | <一列定格> |

每個方向的定格是同一組畫面（例：開場、一張章節字卡、真實畫面裡浮起一個元件、片尾），只差在風格，看得出差別。

**預計**：<什麼時候給你看剪好的定格，什麼時候交片。>

## 拍之前要先補的地方
<只在有需要時才寫：在副本裡補接的線、在副本照規格修好的產品錯（跑版、爆版、破圖…），各一句。賣點靠補接的線的話，要明說正式產品還沒有。>
```

**寫法**：
- **具體人話**：寫看得到的東西，例如誰、哪個畫面、按了什麼、變成什麼樣子。
- **不用術語**：不寫 take、jump、cue、1x、split、token、元件或檔案名稱、規格編號。畫面上的英文介面文字，只在真的需要時才引用。
- **不重複**：故事只講一次。段落表的「畫面」欄，不要重述旁白已經講過的事。
- **不放進提案的**：
  - 簡報表裡已經定好的事，例如觀眾、旁白聲音、名稱（名稱只有跟預設不同時才寫）。
  - 自檢表、避開破音字的清單、評分表：這些放在 `notes/`。
- **寫完，用負責人的眼睛讀一遍**：刪掉不影響他做決定的句子，把他看不懂的詞換掉。

**自己用的完整段落表**（放在 `notes/beats.md`，不交給負責人）：

| # | 秒數 | 觀眾這段要懂什麼 | 什麼畫面最能表達（真實介面的哪個狀態，或補畫） | 旁白 | 這段和痛點的關係 |
|---|---|---|---|---|---|

每一列的最後一欄都必須填得出來。填不出來的那一列，就是會被說「硬要」的段落，刪掉。

### 補畫素材的評估（每一段都過一次，結果放 `notes/beats.md` 段落表下方）

**真實介面優先，但不是唯一。** 先寫「觀眾這段要懂什麼」，再問什麼畫面最能表達它：
- 真實介面拍得出來、看得懂 → 用真實介面（可以布景，見 capture.md）。
- 真實介面說不清楚的（看不見的過程、跨很長時間的累積、抽象的規模、產品之外的處境）→ 考慮補畫。
- 列出**補畫了哪幾段**、**考慮過但不補的**，各附一句理由；這張表也放進第二關的素材審查表旁邊。

補畫的界線：
- **主體是真實畫面，補畫只說明真實畫面說不清楚的部分。** Apple 的 App Store 預覽影片 "previews may only use video screen captures of the app itself… You can add narration and video or textual overlays to help explain anything that isn't clear from the video alone"（https://developer.apple.com/app-store/review/guidelines/ ）；Google Play 的預覽影片 "Aim for at least 80% of the video to be representative of the user experience." / "Limit title screens, logos, cutscenes, or other pre-rendered or promotional content."（https://support.google.com/googleplay/android-developer/answer/9866151 ）；Microsoft Store 的預告片 "Trailers are short videos that give customers a way to see your product in action"（https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images ）。
- **不暗示產品沒有的功能，不冒充真的示範。** Apple "Ensure that any transitions between scenes don't imply functionality that your app doesn't include."（https://developer.apple.com/app-store/app-previews/ ）；美國 FTC 談產品示範畫面 "the visual must be a truthful representation of what it can do."（https://www.ftc.gov/news-events/blogs/business-blog/2014/01/less-meets-eye ）。所以補畫不冒充真實的品牌、裝置或人，也不畫成像是產品真的畫面。
- **有目的，不裝飾。** Atlassian 的插畫原則 "Illustrations help convey complex ideas in a simple way." / "Visuals in product should always support the goal and context for the user, rather than being purely decorative."（https://atlassian.design/foundations/illustrations ）。跟故事無關的氣氛圖不放。
- **同一套視覺語言**：補畫用這支片選定的風格（第 6 節）和產品自己的設計語言。這一條沒有找到一手來源逐字這樣寫，最接近的是 Atlassian "Always follow the brand guidance for product illustrations"（https://atlassian.design/foundations/illustrations ），屬於本技能自己的規定（原則 6「現代、克制」）。

## 4. 旁白

- **先寫旁白，影片的長度由旁白決定。**
- **講情緒和後果，不講點擊步驟。** 不寫「選好專案，設好到期日」，而是寫事情因此有了著落。
- **節奏**：zh-TW 的宣傳旁白每秒大約 4–5 個字，句子之間至少留 0.15 秒。關鍵畫面要停留到那句話唸完。
- **容易聽錯的字**：只要避開**在這句話裡**容易唸錯或聽錯的字。例：「訊息的縫裡」的「縫」聽起來像「墳」，改成「被訊息淹沒」。像「還、了、著」這種常見的多音字不用全部避開，產生聲音之後用聽的確認就好。寫完稿，逐句問自己：只聽聲音、不看字，會不會聽成別的意思？
- **數字和英文**：容易唸錯的縮寫，改寫成好唸的說法。唸法跟寫法不同時，`narration.json` 的 `say` 寫唸法（「二十一」），`sub` 寫字幕上的寫法（「21」）。
- 旁白稿寫在 `narration.json`（見 sound.md），旁白和字幕都從這一份產生。
- **產品名稱**：旁白、字幕、畫面上的字都照官方寫法。

## 5. tagline

- 短、講好處、跟開頭的痛點首尾呼應。
- 不要描述功能流程。例：「從對話到行事曆，一氣呵成」只是在描述流程，不是好處。
- 旁白和畫面可以用不同語言、不同措辭，但說的要是同一件事。例：旁白「一件都不漏」，畫面 "Nothing slips."
- 同一個產品的各支片子，可以沿用已經認可的品牌 tagline；但這支片的收尾要呼應**這支片**的痛點。兩者衝突時，在簡報裡提出來。

## 6. 風格：每支片重新決定

**品質底線不變，樣子跟著產品和故事走。** 負責人要的是「品質達到目標」，不是複製上一支片。上一支片的做法（深色痛點 → 米白解脫、整頁的 Talk／AI／Task／Time 字卡、藍色漸層）只是一個例子。

**不變的品質底線**（quality-bar 的這幾節）：
- 看得懂：字要大，關鍵畫面停到旁白唸完。
- 一氣呵成：沒有突跳、縮放閃一下、卡頓、殘影。
- 素材都包裝過。
- 現代、克制：細邊框加短而淡的陰影；不用厚重投影、霓虹框、3D 傾斜、花俏的擦除。
- 不要簡報風：畫面由真實介面的動作推動，字只出現在大字卡上，不做靜態頁面加條列文字。

**每支片要決定的樣子**，依據有三個：

| 依據 | 看什麼 |
|---|---|
| 產品的視覺調性 | 設計系統的 token：主色、中性色、圓角、字型、密度；產品實際畫面的氣質（安靜、專業、活潑）；logo 的顏色 |
| 故事的情緒 | 痛點有多緊、轉折想帶來什麼感覺（鬆一口氣、驚喜、掌控感）；觀眾是誰 |
| 對標 | 負責人列的 Notion、Figma、Slack、ClickUp、Jira、Facebook、Instagram，挑跟這支片調性最接近的那幾支，學它們的做法 |

要決定的項目（每一項寫在哪裡，見 edit.md「風格」）：
- 色彩和氛圍：故事有幾種情緒（例：轉折前、轉折後），每一種在畫面上是什麼氛圍；情緒轉變怎麼在畫面上看出來，可以靠明暗、色溫、留白、密度的變化，不限「深色轉淺色」，也不限兩種。寫在風格檔的 `moods`。
- 字型：產品字型，再加上中文的顯示字型；每一種字的大小、粗細、字距。寫在風格檔的 `fonts`、`type`。
- 要不要章節字卡、字卡長什麼樣子：哪幾段有字卡寫在故事檔；字卡的版面（字在旁邊或上面）、上面放什麼（章節名、大字、句點）、元件佔多大，寫在風格檔的 `card`。
- 強調的方式：只能用 edit.md 用詞表裡的選項。
- 轉場的手法：要符合一氣呵成的規則。換場和轉折各用哪一種、多長，寫在風格檔的 `transitions`。
- 動態的節奏：引擎畫的東西彈進來的快慢和收尾的穩定度，寫在風格檔的 `motion`；片子的長度和停頓仍由旁白決定。
- 配樂的類型：寫在故事檔的 `sound`（sound.md）。

**怎麼落地**：先定風格才能開始剪。引擎不帶任何預設的外觀，這支片沒指定自己的風格就開不起來；內建範例故事的風格只屬於範例故事，不從它改起。
1. **想 2–3 個差異大的方向**（例：明暗、色溫、留白、字型氣質、字卡形式、轉場和動態的節奏不同），不是同一套配色的深淺版，也不是只換背景色。
   - 其中一個以**產品本身**的風格、調性與配色為出發：人看產品實際的畫面和 logo 來決定，不從 token 自動帶出配色。
   - 其他方向依故事的情緒和對標來想。
2. **每個方向寫成一個風格檔**：`video/src/style/<方向>.ts`，欄位見 edit.md「風格」。值依那個方向重新決定；氛圍的名稱每個方向都一樣（例：轉折前、轉折後各一個），鏡頭才能直接換風格比較。
3. **用同一組畫面比**：
   - 拍一小段推薦故事轉折那一刻的產品畫面（幾秒就夠），用 `c.rect()` 記下要放上字卡的元件。
   - 寫一個只用來比風格的短故事檔 `video/src/story/<片名>-style.story.ts`：開場大字、一張章節字卡展開成那個畫面、畫面裡浮起一個元件、片尾；轉折前、後各用一種氛圍（故事檔的寫法見 edit.md）。
4. **每個方向出同一組秒數的定格**：`STORY=<片名>-style STYLE=<方向> PORT=5190 node scripts/stills.cjs stills/<方向> <秒數…>`（不必改故事檔的 `style`），每個方向排成一列放進提案（第 3 節）。
5. **定案**：負責人選定（他沒說要換，就用你建議的）之後，這支片故事檔的 `style` 改成那個方向，細節寫在 `notes/style.md`；`brand` 照 edit.md 換成產品的。
6. 第二關用剪好的實際畫面，確認選定的風格套在整支片上的樣子。

**節奏**：負責人第一次選了「節奏快剪」，後來發現「太快、看不懂」，最後認可的是「節奏緊湊、鏡頭連續」。所以不管是什麼風格：
- 「快」只能是沒有空轉。
- 每個動作都要看得清楚。

## 7. 交出去之前的自檢題（結果放在 notes/，不放進提案）

0. 這個故事是從候選裡選出來的，還是直接照抄 repo 的 demo？有沒有跟已經認可的成片重複？
1. 只看段落表的「旁白」那一欄，故事讀得通嗎？
2. 只看「畫面」那一欄，看得出主角遇到什麼事、最後怎麼解決嗎？
3. 故事用到的每個部分（多個產品時，每個產品）都是同一件事的一部分嗎？還是在逐一介紹功能？
4. 賣點是只有這個產品做得到的事嗎？
5. tagline 呼應開頭的痛點了嗎？收尾的畫面上，看得到開頭的問題被解決了嗎？
6. 有沒有哪一段，是因為「這個功能很酷」才放進來的？
7. 產品名稱、人名、數字，在每一處都寫得一致嗎？
8. 有沒有可能被聽錯的字？
