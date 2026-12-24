# calendar.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Calendar/calendar.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 月檢視放在主區(「放在哪裡」)的使用者原話

規則留在 `calendar.spec.md`「何時用」。

出處(2026-11-27,逐字):user 問(問句)「再者是這類型的行事曆通常也不會放進這麼小的容器裡面，感覺根本看不到事件，我隨便猜的感覺至少都要佔據畫面的一半以上才能看得出有什麼資訊吧？所以其實這個行事曆非常多數的情況根本不會放在側邊欄內？反而佔滿整個畫面的情況更多？」;AI 提議這一句後,user(條件式)「你確定有查證過且符合我們ds一致的設計語言且不違背世界級的設計就照你建議」—— 條件由 AI 查證(下列兩家原頁逐字;DS 一致:指向既有「何時不用」,不另立規則)【條件成立 → 定】

## 詳情為什麼要分「只能看」(`eventDetail.isEditable`)

規則留在 `calendar.spec.md`「API(第一段)」。

【`isEditable` 本身是 AI 推導:6c21636b(2026-11-24)寫進規格,2026-11-24 決策總帳沒有 user 原話;2026-11-26 決策卡 user 留言(問句)「這個詳情不是 就地編輯嗎？為何還會有分只能看的時候？」,看過 AI 說明(保留,即 DS 就地編輯既有的權限鎖 `packages/design-system/src/components/InlineEdit/inline-edit.spec.md:54`、`:142`)後點選「了解,照這樣做」】

## `eventDetail.fields` 命名對照裡拿掉的引文

規則留在 `calendar.spec.md`「API(第一段)」。

Braintree Hosted Fields `fields`「A set of options for each field.」,其中 `cvv` 一列寫「omit all other fields to only collect CVV」(<https://braintree.github.io/braintree-web/current/module-braintree-web_hosted-fields.html>)(兩家 2026-12-08 讀;兩家都是逐欄給設定的物件,本元件是清單)

## 「新事件」可以不畫(`hideCreate`)的使用者原話

規則留在 `calendar.spec.md`「日期格與事件方塊:可點或唯讀」。

【U1 第二種情境:AI 提的方案乙、user 選定 —— 方案原文「加一個明示參數，讓頁面宣告「新增入口在頁首」，這時工具列就不畫「新事件」。這樣也守住你 9 月定的規則：不用「有沒有傳回呼」來決定畫不畫。」,user 2026-11-29 回「「1 可以、2 乙」」】

## 「詳情只能看」查證更正的經過

規則留在 `calendar.spec.md`「日期格與事件方塊:可點或唯讀」。

2026-11-26 前這裡引的 `dialog-utils.ts` 只有算浮層位置的 `calculatePosition`、沒有唯讀邏輯,出處不實,已換

## 為什麼要框、框只圍格子區的起因與使用者原話

規則留在 `calendar.spec.md`「外殼(四種檢視共用)」。

起因(2026-11-26):user 問(逐字,問句,不是決定)「行事曆應該一整個像是一個 table 元件用邊框圈出範圍嗎？ 若是的話，那其上下左右是否也應該要保留邊距？我看分割畫面側欄的範例沒有保留下邊距 此外我也好奇世界級的設計是如何畫這個元件的邊？或是如何定義它的邊」。

**2026-11-27 改成「框只圍格子區、工具列在框外」(同 DataTable)**。user 原話(逐字):「2.但其實這個行事曆的組合，其實更像是 table 加上其上方工具列的概念吧？就只是差在行事曆本身左右下到底應該延伸到容器邊界還是應該像table一樣是一個框起來的範圍，世界級的設計也差不多不脫離此吧？」(問句);「但關於第二題，我看你畫框的方式其實是不一樣的欸，表格是只畫在表格上，行事曆是把工具列也整個包起來，其實這就是我之前要你研究的東西…」;「然後我們表格其實沒有定義延伸到邊界的部分吧？只有有框與無框的樣式差異而已吧？⏎⏎但行事曆確實在市面上很常看到延伸到容器邊界緊貼著左右下邊的，如果畫框那應該就是長得跟表格十分類似吧」(問句)。**被取代**:2026-11-26 版的「工具列在框裡(與 DataTable 唯一的差別)」是 AI 選的、沒有 user 原話。

## 框跟著貼邊走(`flush` 一個設定)的使用者原話與取代紀錄

規則留在 `calendar.spec.md`「外殼(四種檢視共用)」。

「不貼邊又不加框」「貼邊又加框」兩種組合不存在【AI 推導:照下面原話「貼邊…不得有框」「不貼邊就是必須要有外框」】。user 原話(2026-11-29 154 決策頁留言,逐字;句尾問號的是問句):「可以貼邊也可以不貼邊吧？這部分是消費者自己可以決定吧？」「然後貼邊就是左右下都是邊距0然後不得有框,」「然後不貼邊就是必須要有外框，然後行事曆就會跟表格很類似吧？左右和底部都是距離邊距loose吧？這之前不是講過嗎？然後我覺得預設都給不貼邊的好了」;合成一個參數、拿掉 `bordered` 是 AI 的建議,user 回「第六題先選甲，其他照你建議」採納。**取代**:152 決策頁第 6 題的「甲 預設有框 + bordered 可拿掉」與 11-27 記的「貼邊自動無框維持甲(手動)」

(2026-05-01 退役的 `DialogBody flush` = 容器撤自己的內距,同一個「貼邊」意思的容器那一面,已不存在)

**user 確認(2026-11-27,逐字)**:貼邊時格子左右**不內縮**(第一欄的日期離容器邊 4 = 格子自己的內距,見「間距」)——「1. 不要」;工具列改成框外一列 `sm`(高 48 → 標準密度 28 / 寬鬆密度 32,見「工具列」)——「2. 可以」

## 最外圈格線不疊成雙線的稽核來源

規則留在 `calendar.spec.md`「外殼(四種檢視共用)」。

(`calendar-month-grid.tsx` 格子 class 的註解「最後一週不畫下線 —— 根節點外框已經是那一條,兩條疊成 2px 雙線(稽核 D6)」;2026-11-27 起「根節點外框」= 格子區的框)

## 四周距離「由容器給、範例不寫死」的經過

規則留在 `calendar.spec.md`「外殼(四種檢視共用)」。

(user 2026-11-29 晚,逐字:「他就只是把header拿掉本身也還是body吧？那為何不直接按著layout space設計原則就好？有很難推斷嗎？哪裡有矛盾呢？」(問句)「確認不要漂移」;取代 eb985952 AI 自寫的「範例外層一律 p-loose」)

2026-11-29 產品 canary 回報後更正,原範例給 `loose`

沒有頁首時外層的頂只由 V12P 守(對照組:外層改回手寫四邊 `loose` → 16 格全紅);layout-body-edges 原本全 DS 通用的 (d)「沒宣告卻自己寫上內距」與它的 ψ 對照組 2026-12-03 拿掉(BL-093,見 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md` 規則 2 開頭)

## 標題下限 128 的推導與使用者原話

規則留在 `calendar.spec.md`「工具列(四種檢視共用)」。

**行事曆自己的下限 = 128(2026-12-05 AI 推導、user 採納,原話「都照你建議」;依【TITLE-MIN-WIDTH(定)】:下限越小越好,取這個寬度下顯示出來的內容在該情境是否可接受(協調者整理;user 原話見 `packages/design-system/src/patterns/action-bar/action-bar.spec.md` 第七節「下限」列);一般標題列的 160 不共用,user 原話(問句)「像這種月曆的標題都短短吧,且完全可以預測最長會是多寬，不可能共用常數吧？」)**

量的那台沒有 Roboto、落到 `system-ui`(2026-12-12 BL-284 同一台 Chromium 複量:沒有 Roboto、整串堆疊與 `system-ui` 同寬,en-US 日 153.9)

候選 156 / 160 多出來的寬:en-US 多保住日檢視的年份;zh-TW 必須完整的標題一個字也不多,只多露出可截的跨月週後半(「2026年10月至2…」→「2026年10月至2026…」),卻讓工具列在 600 / 480 / 400 早一階收

2026-12-06 BL-249 丁,user 條件同意,原話「確保此方式足夠通用且符合我們ds一致的設計語言就照你建議「丁」」;本句寫法 AI 推導(依【TITLE-MIN-WIDTH(定)】「越小越好、每個地方可以不同」)、user 採納:2026-12-06 檢視頁「0.1.0-beta.160 A 題改完實量:行事曆窄視窗」對這句改寫留言,原話「可以」)

## 週數欄改成跟日期格同一套的起因與使用者原話

規則留在 `calendar.spec.md`「Cell 規則」。

起因:user 問「你確定目前 calendar 週數欄位的寬度是取決於最大週數的寬度加上左右邊距？然後左右邊距跟日期距離左邊的邊距是一樣的？」—— 實量不是:原本欄寬 = 2 × 4 + `2ch`(Q10b 的「格子左內距 × 2 + 最寬週數」),週數左右各約 3.6,日期數字卻因為放在 24 的框裡置中、離格線約 7.2。選項由 AI 提,user 選「跟日期格同一套」並回「所以現在日期已經放在24*24格子裡了？若是的話，照你建議」(已確認日期框就是 24 × 24)

(2026-11-29 前是「星期列的灰底條延伸到欄頭」【AI 推導】)

## 格子改成自己略過點擊、不再擋冒泡之前的狀況

規則留在 `calendar.spec.md`「Cell 規則」。

之前三者各自 `stopPropagation`,DS 鎖的 1.1.15 在按下時就關,測不到

## 間距重做的起因

規則留在 `calendar.spec.md`「間距」。

起因:user 問日期框左邊距 6px 的依據 —— 6px 是 2026-04-21 首版(86c5436c)AI 寫的 `p-1.5`,沒有依據;同時盤點出格內一串寫死的尺寸

## 色條 2px 取代了哪兩種舊幾何

規則留在 `calendar.spec.md`「事件的兩種長相」。

(2026-12-02 取代 CLICKUP-BAR 形狀列的「撐滿方塊高、寬 4、四角圓」與 BAR(定) 的「字高、上下置中」)

## 清單列距 4 的舊說法與上限 9 列的由來

規則留在 `calendar.spec.md`「「+N」清單浮層」。

(2026-12-05 改寫前,舊的韻律規則要「上 = 列與列 = 下」,這裡才寫成例外;2026-12-06 前寫「4 不是版面間距 → 不算一串」;值都不變)

**N = 9**【MORE-CAP(定):user 2026-11-26 決策卡點選「維持 9 列」;數值的由來是 AI 推導 —— 取 DS 清單型浮層單行列的同一個 N(`packages/design-system/src/tokens/elevation/overlay-geometry.ts` `OVERLAY_LIST_ROWS.single`,由來是最接近改前寫死的 300px);標準密度上限 = 框 2 + 標題列 45 + 9 ×(24 + 4)+ 12 = 311px;對照 Google Calendar 的 480 ≈ N = 15(479px);常數 `calendar-more-list.tsx` `CALENDAR_MORE_LIST_ROWS`】

## 「點事件開對話框直接改」查證更正的經過

規則留在 `calendar.spec.md`「事件詳情浮層」。

MUI X 點事件開對話框直接改、有全天開關(官方文件「Click any event in the demo below to open the dialog. From there you can edit the event details or delete it.」「General: title, start/end date and time, all-day toggle, resource and color selectors, and description.」,<https://mui.com/x/react-scheduler/event-calendar/editing/>;2026-11-26 前引的 `dialog-utils.ts` 只算浮層位置、不支持這句,已換)

## 詳情客製(間距大檔、標題字、不畫底線)的來源與舊寫法

規則留在 `calendar.spec.md`「事件詳情浮層」。

值的來源

(2026-11-28 前本段把大檔寫成「T1 甲大密度,AI 建議、user「我沒回應的就是沒有意見」」、欄距寫成「T2 照 AI 建議」,寫低了)

【第 3 題 user 提法,見上;留白草案 T1 甲照這個提法】;標題字底 → 第一欄標籤頂 = `loose`(24),只由標題列下內距給、內文頂 0【user「詳情感覺可以照你建議」;通則規則 2 是 `tight`】

【T5 甲 16,AI 建議;通則規則 4 hug 是「與頂部同值」,閘 `scripts/gates/browser/layout-body-edges-invariant.mjs` 例外帳 `calendar-event-detail-bottom-tight`】

user(問句)「但我也想知道詳情的標頭標題是否應該大一點？跟modal的標頭那種標題一樣大？」、「這個變大的標題會與右邊的操作項目垂直置中嗎？然後標題的上邊距是tight,距離下方field是loose?」→ 定「1. 照你建議」

標題列**不畫底線**(152 決策頁第 3 題 user 提法「…然後把header下底線拿掉…」,原話見上方「外殼」;留白草案 T3 user 問「為何不能維持原本的結構單純把分隔線隱藏起來就好？」,第 3 輪 AI 評估改結構、user「詳情感覺可以照你建議」)

(2026-11-27 前:14px 標題、上下 tight + 分隔線 = 45 + 1;更早標題列放 sm 就地編輯框,52 / 56)

## 結束早於開始走錯誤態的核對紀錄

規則留在 `calendar.spec.md`「事件詳情浮層」。

錯誤態 = `packages/design-system/src/components/InlineEdit/inline-edit.spec.md`「驗證」:「若 edit 態需要驗證,consumer 透過 `renderEdit` 傳入帶 `error` 的 Field 控件,並在 `onCommit` 做值檢查（reject 時可不呼叫真正的資料更新）」;`packages/design-system/src/components/Field/form-validation.spec.md`「驗證分層」:「兩者都透過 `error` prop / Field context 的 `invalid` 呈現,視覺上一致(紅框 + error message)」、「error border 紅色之外必有文字訊息(WCAG 1.4.1 不僅靠顏色)」(2026-12-08 規格核對 M7)

## 詳情寬 432 → 288 → 360 的沿革

規則留在 `calendar.spec.md`「事件詳情浮層」。

沿革(`packages/design-system/src/components/Calendar/calendar-decision-ledger.spec.md`):2026-12-08 前是 27rem = 432(同一個常數 `CALENDAR_EVENT_DETAIL_WIDTH_PX`,2026-12-08 刪、2026-12-09 以 360 加回),為了讓一列的 `DatePicker.Range showTime` 兩端不被裁 —— 決策 DETAIL-WIDTH(定)416 與 DT-CUSTOM(定)的寬 432 由 DT-SPLIT(定)取代;2026-12-08 到 12-09 的 **寬** = Popover 預設 18rem = 288(DT-SPLIT(定)「寬回到 Popover 預設 288」,user「popover內我覺得好像可以把起訖拆開」,參考做法「起訖拆兩列、全部用窄寬」),由本條 DT-WIDTH-360(定)取代

## 日期段格式 `eventDateFormat` 的回報來源與舊做法

規則留在 `calendar.spec.md`「事件詳情浮層」。

(2026-11-29 BL-069 產品回報:英文介面、平台日期統一「2026/11/30」;形狀、套用範圍與下列細節都是【AI 推導】;名字過 AGENTS.md「命名 3 重 test」,見本條下表)

(2026-12-08 實量;2026-12-01 前只能借 `locale: 'zh-TW'`,連接字跟著變成「至」、編輯中的日期選擇也是 zh-TW —— BL-095)

## 詳情開在哪一側的舊做法

規則留在 `calendar.spec.md`「事件詳情浮層」。

(2026-11-26 前是【AI 推導】的「朝格陣中央」:左半邊的欄往右、右半邊往左,已由本條取代)

## 窄欄門檻 60 的實量

規則留在 `calendar.spec.md`「窄寬度(桌機 RWD)」。

2026-11-25 在 1280 × 900 實量現有範例的欄寬:展示 / 設計規格 178、設計原則 141.14、「與 DatePicker 的分工」(半寬)69.28,都沒有跨過;展示「窄視窗(分割畫面)」(2026-11-27 前是「分割畫面側欄(窄寬)」,側欄 400 寬時 56.9;改成行事曆頁在 440 寬的瀏覽器視窗、Menu 收成細列、月曆貼邊不加框,見「何時用」放在哪裡;2026-11-28 實量 56.0)跨過

**有時間字之後的實量**(2026-11-25,團隊行事曆,zh-TW 預設格式;回報 user;門檻照現值【AI 推導】,是否調整待 user 看):時間字連同後面的間隔約 62–68(「上午9:30」62、「上午10:00」68.4),一列可放字的寬 = 欄寬 − 25(格線 1 + 格子左右內距 8 + 色條與間隔 8 + 右內距 8)→ 欄寬 61 起時間字出現,但標題要到欄寬約 101–107 才放得下一個中文字(「下午2:00」101、「上午10:00」107;在那之前畫面只有被截斷的時間,例欄寬 69.28「上午…」、100「上午10:0…」),放得下 2 個中文字要欄寬約 115–121;現有範例:展示 / 設計規格 178(標題約 6 字)、設計原則 141.14(約 3 字)、「與 DatePicker 的分工」69.28(標題 0 字、時間被截斷)

## 引到別份規格、但那邊已經沒有這一句的舊引文(規格裡改成那邊現在的原句)

規則留在 `calendar.spec.md`「外殼(四種檢視共用)」。

`packages/design-system/src/components/DataTable/data-table.spec.md`「禁止事項」「Toolbar 不內建在 DataTable 裡——toolbar 是外部組合，職責分離」

判定條件「body 撤掉左右 chrome padding(`!px-0`)… item 自帶 `px-loose`」

同檔規則 1「任何內容左右 padding 最終 = `loose`」

## 閘說明兩條條件的舊寫法(規格改寫成 S4 / S5,內容相同)與圓角的舊引文(`radius.css` 沒有這一句)

規則留在 `calendar.spec.md`「間距」。

`packages/design-system/src/tokens/radius/radius.css`「短邊 ≤ 10px 用 sm」

含「最小高的週:事件列 24、下內距 4」與「容器再矮,事件列與「+N」列仍是 24」

## 「事件詳情浮層」外殼:三件客製的原話(同樣兩句逐字在決策總帳 DT-CUSTOM(定) 列)

- 大檔、欄與欄 `tight`、標題列不畫底線三件的原話(152 決策頁第 3 題,逐字,問句):「針對這種就地編輯的詳情 popover,對此 popover 開 layout space 的 lg mode⏎field之間的間距是 tight,其他間距都按照規範，然後把header下底線拿掉⏎針對這種情境客製化成這樣,如何？」;2026-11-28 確認(逐字節錄)「…行事曆詳情確實是我確認也覺得沒問題的…」。

## 「依賴的跨元件工作」整段(做行事曆時一起改的別的元件,都做完了)

2026-12-24 搬來。規則各自留在那些元件的規格,`calendar.spec.md` 不再列。

**依賴的跨元件工作(已完成)**:Popover 展開型定位與可用高;清單類浮層高度上限可調 + 半列原則【C9】;InlineEdit「卸載時仍在編輯 = 提交」;Select 選項帶類別色(`SelectOption.tagVariant`,不上擴到 SelectMenu,`../Select/select.spec.md`「tag 模式」);`categorical-color.ts` 的 `CAT_ACCENT` 給色條、neutral 事件色;全 DS 日期元件預設 zh-TW 與週起始日從 `Intl` 推【Q9(定)、WS(定)】;focus-canonical / keyboard-model-canonical 的 Calendar 列。
