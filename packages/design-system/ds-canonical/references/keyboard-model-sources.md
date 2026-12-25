# 鍵盤規則是誰定的(`keyboard-model-canonical.md` 的來源總帳)—— 只在要查一條規則的來歷、或要改掉它之前讀;照規則做事不用讀

收的是:user 原話逐字、哪些是 AI 推導、已撤回的判準、規則訂定的起因。現行規則只住 `keyboard-model-canonical.md`,兩邊不同時以它為準。
以下是 2026-12-23 從該檔逐字搬來的原文。文中的「本檔」「該節」「上方」指 `keyboard-model-canonical.md` 搬家前的同名段落;「本檔開頭」那一則追問在下一節。

## 起因

起因是 user 2026-09-24 的追問:「這個也要追根究底不一樣的合理理由吧?世界級的設計是怎樣?真的需要不同的鍵盤操作?
為何一個是按 tab 上下移動一個是按上下?這樣鍵盤的操作方式是否不一致?同一套世界級的設計系統會這樣不一致嗎?」

## 「鍵盤操作可以不一致嗎」—— 可以,但不是免費的(2026-09-24,user 追問到底才查出來的一層)

user 逐字:「所以這代表鍵盤操作可以不一致?世界級的設計也是如此?你為何都要我追問問題的根本?」

## 來源總帳(M36:區分 user 拍板與 AI 推導)

| 內容 | 來源 | 性質 |
|---|---|---|
| 追問「兩種鍵盤操作是否不一致 / 世界級會這樣嗎」 | user 2026-09-24 逐字(見本檔開頭) | **user 提出的問題**,不是裁示 |
| 指出「treeview 用在 sidebar 也會有目前選到哪一個的狀態」 | user 2026-09-24 逐字:「我他媽看不懂你講什麼,我們的 treeview 不是有可以用在 sidebar嗎?那不就也是會有目前選到哪一個的狀態?仔細全盤研究查查」 | **user 的反證**,直接推翻了下一列那條 AI 判準 |
| 「有沒有目前選到哪一個的狀態」當分界 | AI 2026-09-24 推導 | **已撤回**,一手反證見上方 ⚠️ 段 |
| 「能不能右鍵『在新分頁開啟』」當分界 | AI 2026-09-24 推導 | **已撤回** —— user 逐字戳破:「你他媽每個節點也有可能有自己的連結啊,你他媽不要再導果為因,仔細研究世界級的設計看到底要怎麼設計」。一手反證:APG Navigation Treeview 的 treeitem 就是 `<a href>` |
| 「Primer 把 global sidebar navigation 列在 tree 不適合的清單裡」被寫成像禁令 | AI 2026-09-24 **誤讀** | **已撤回** —— user 逐字:「Sidebar 就是有可能會用到 treeview 啊,你自己看 notion 不也是嗎?憑什麼禁止?應該基於此去研究到底該怎麼定義吧?」兩層誤讀:(1) 原文是 **global** sidebar navigation(全站主導覽),我只記住 sidebar navigation;(2) 原文是「不要**為了突破四層上限**而把 NavList 換成 tree」,我只記住後半句。**Primer 同一個 repo 的 `ui-patterns/navigation.mdx` 正面寫著 TreeView "It's often used in the sidebar of a split page layout"**,跟 NavList 同一句。這是 M36 那一類:把自己讀出來的範圍當成原文寫的範圍 |
| 五條判準(選取並施加動作 / 鍵盤需求 / 深度無上界 / 使用者產生且可改動 / 不保證換 URL) | 從 ARIA 角色譜系、APG Caution、Primer、Apple HIG、Carbon、Ant 歸納 | **AI 的組裝動作** —— 每一條都有一手引文,但**沒有任何一家把五條寫成一張判定表**。第 4 條的方向性(能改動 → 該用樹)是 AI 加的,Apple 只說「outline view 可以讓人編輯/重排/增刪」 |
| 「量級」當判準 | AI 2026-09-24 推導 | **已降級** —— 查無任何一手來源拿項目數當 tree/nav 分界;APG 的 ">7 root nodes" 是「樹要不要加打字前導」的門檻,不是「該不該用樹」 |
| 「三個族群訊號不對稱」 | 從 APG 那一句的**句子結構**指出(它同時點名 mouse↔visual、AT↔ARIA,唯獨漏掉中間那一格) | **AI 的推論** —— APG 沒有說「所以第三個族群沒有訊號」 |
| 把 APG 講 keyboard shortcuts 的 discoverability 論證套到方向鍵模型上 | 類比 | **AI 的類比** —— 那段的字面主題是 shortcuts。兩者都是「非預設鍵、要先知道才會用」,我認為類比成立,但它是類比不是原文 |
| 「兩個前提」(已認得的 pattern + 完整實作) | 從 Microsoft 的 "familiar UI patterns" 與 APG 的 "only possible if" 歸納 | **AI 的組裝** —— 沒有任何一家把它寫成這兩條 |
| 「Primer 那句 never 的精確範圍」 | 讀 `nav-list.mdx` 緊接兩行的上下文 | **AI 的解讀** —— 原文字面的 never 讀起來更絕對 |
| 「GitHub 的檔案樹節點就是 `<a href>`」 | AI 2026-09-24 對話中的斷言 | **已撤回,無法證實** —— GitHub 2025-01 官方文章逐字寫「Nodes on tree view constructs are tree items, not links」,且把「Supporting links inside a node」列為未來工作。本檔的反證改用 APG 官方範例(那個確實是 `<a href>`) |
| 「兩種模型並存是常態」 | VS Code 原始碼 + 官方 accessibility 文件 + GitHub/Primer 原始碼與文件 | **一手實證** |
| 「『各自一個』才是預設」→ `SidebarMenu`「每項一個 Tab 停靠點,無方向鍵」 | AI 2026-09-24 從 VS Code 那句話推出 | **已撤回(2026-09-25)** —— user 選了路線乙(下一列);VS Code 那句話只支持「收成一個要有理由」,本檔現在寫明理由 |
| 側欄、樹、FileUpload 檔案清單走路線乙(一串一站、`→` 進列上小按鈕、`Tab` 一下離開) | **user 2026-09-25 附條件同意**,逐字:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」;條件查證 = AI 研究(待辦總帳 B9) | user 拍板(附條件,條件已查證成立) |
| 路線乙表格裡「按鈕上 `↑` `↓` 回到上下一項」「鍵盤走到的按鈕要看得見」「頭尾不繞回」「按鈕上 `Home` / `End`」「會開選單的小按鈕 `↓` 也是換項」 | 依 Adobe / Fluent / VS Code 一手;後兩條是三處實作不一致時統一成側欄做法 | **AI 推導**,user 2026-09-26 以同意清單(35 個細節,含 X4 / X6)整批同意;「按鈕上按 `Esc`」刻意不規定(未拍板) |
| 不能打字的選項清單 `Enter` 與空白鍵都是選這一項 | 句子是 AI 的白話(待辦總帳 L7 第 2 條);一手 = W3C 單選下拉範例、Fluent Dropdown | user 2026-09-26 同意(附條件,逐字見該節);L7 另一句「滑鼠點到哪一格,鍵盤位置就跟到哪一格」只管試算表模式,住 `data-table.spec.md`「試算表模式」(2026-09-26 寫入) |
| `TreeView` 改用 `treegrid` 身分 | 待辦總帳 B9「樹改用樹狀表格身分」;理由(W3C 只在樹狀表格定義列上按鈕)是 AI 研究 | 隨路線乙拍板 |
| 選單開著按 `Tab` = 收起全部、從觸發鈕往下走;子選單 `Esc` 只關一層 | **user 2026-09-25 附條件同意**,逐字見「彈出框開著時的 Tab 與 Esc」;條件查證 = AI 研究(待辦總帳 B10 / B11) | user 拍板(附條件,條件已查證成立) |
| 不能打字的單選下拉同樣收起並選定反白項、可打字的補「選定」 | user 追問:「看最後是怎樣定義，選單類應該要一致吧？這樣才符合世界級的設計？」——問句 + 一致性原則;AI 為滿足「選單類一致」而延伸,回覆已明寫 | **AI 延伸,user 可在預覽否決**(待辦總帳 B11) |
| 「Tab 換區、方向鍵在區裡走、Esc 退一步」這句總結 | 從 W3C 通則、Apple WWDC、本檔各節歸納 | **AI 的歸納**,不是任何一家的原文 |
| 關閉後焦點去哪(`Esc` 之外的三列) | 待辦總帳 A1 列的研究結論 | **AI 研究的歸納**;`Esc` 那一列是 W3C 原文 |
| 送出成功一律用 Toast | **user 2026-10-01 逐字**:「以上噎一律處理到完美，然後送出成功跳提示」(待辦總帳 N64) | user 拍板(Toast 的用法、文案句型、每個 story root 掛一個 Toaster 是 AI 依 toast.spec.md 落地) |
| 「焦點所在的控件自己那一層也算一層」(改過的欄位 / 就地編輯 / 格游標 / 格內模式 / LinkInput 草稿 / DatePicker 草稿 / 拖曳中);彈出層開著時只關彈出層不回復;沒有表單引擎的 `<Input>` 沒有層;DS 表單範例改接 hook、結構示範與 test-only 夾具維持純輸入框 | 從 APG dialog / grid / combobox、React Aria SearchField / ComboBox、MUI Autocomplete、Primer useOnEscapePress 歸納(待辦總帳 N68) | **AI 推導**,user 可在預覽否決;「哪些範例維持純輸入框」是 AI 的範圍判斷 |
| LinkInput 的草稿 / 編輯態在同一個 `<input>` 上比 consumer 的 `onKeyDown` 更內層(先收它);鍵盤 Enter / Esc 後焦點給鉛筆;Enter 在網址無效 / 清空時留在輸入框;LinkInput 不在 `getInputProps` 支援清單 | 依 InlineEdit「退出 edit 態(focus 分流)」既有規則 + 2026-10-01 實測(連結狀態不渲 input,表單的 props 到不了) | **AI 推導**(待辦總帳 N68 / N85) |
| 「按了之後自己變停用:焦點留在原處」(忙碌一律、disabled 在握著焦點時才改可聚焦停用;長相同原生停用;Tooltip 用的 aria-disabled 長相不變);更新表單送出成功後剛送出的值成為新基準;分頁 / 輪播 / 面板 / 輸入盒同族一併 | 從 WHATWG focus fixup、APG keyboard-interface 兩條慣例、React Aria / Primer / Ant / Fluent / Material Web / Ariakit 歸納(待辦總帳 N69) | **AI 推導**(「只在握著焦點時才改」的收窄是 AI 的綜合,不是任何一家原文);MUI 是反例 |
| 觸發欄位 + 它的彈出層 = 同一個欄位(開啟時焦點搬進浮層不算 blur) | React Aria useSelect(觸發鈕 blur 在選單開著時 return,<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/select/useSelect.ts#L244-L251>)/ useComboBox(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/combobox/useComboBox.ts#L269-L280>)、rc-select `getSelectElements` = 容器 + 彈出層(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L570-L573>)(待辦總帳 N83) | **AI 推導**,修的是 2026-10-01 實測到的誤報(必填錯誤在還沒選時就長出來) |
| `DialogContent` / `SheetContent` 預設記開啟者、沒有觸發點就還;開啟者住在選單裡 → 還給選單的觸發鈕 | W3C dialog 關閉後焦點、React Aria FocusScope、Radix 只還 Trigger 的根因(待辦總帳 OE29) | **AI 推導**(DS 層預設行為改變,影響所有 consumer 的受控對話框) |
| AgentPanel 輸入盒:textarea 握著焦點時按附件 × / + / 送出 / 停止焦點不動;鍵盤移除接力 → 下一顆 × → 前一顆 → textarea;移除接力三份收成 `lib/collection-removal-focus.ts` | combobox.spec.md 既有接力規則 + rc-select / MUI 擋 mousedown 的既有出處(待辦總帳 OE30) | **AI 推導**;「+ / 送出 / 停止也算同一個控件的零件」是同根延伸 |
| 「鍵盤移除接力」公開做法的介面(`fallback` 必填 —— 2026-11-29 公開前叫 `owner`,命名三重 test 改名、「公開名的命名三重 test」;`selector`、`removed` 可傳那一項裡的任何元素、落點看 visibility / disabled、傳了 `removed` 就只看它與容器、`fallback` 為 null 時退到接得住焦點的容器);第 5 條「落點跟著停靠點種類」;列 key 用 id;側欄的 fallback;「表格列」那一列(順序由協調者 2026-11-29 確認,一手見該節) | 下游工作區 11-27 回報 H15 / H19(逐字見該節)+ 工作區 11-29 回覆他們那一份的用法;既有規則 = combobox.spec.md / file-upload.spec.md / tree-view.spec.md N46 | **AI 推導**(工程介面;側欄 fallback 是 AI 依 W3C dialog「another element that provides logical work flow」的同一個想法推的,user 沒有逐字定過) |
| 第 6 條「從這一項開出來的浮層裡移除」:以浮層關閉後要回去的那一顆為準、交給浮層關閉那一步,落點取「同一顆在下一列」(待辦 BL-064) | W3C dialog「The invoking element no longer exists」+ APG keyboard interface「deleting an item from a list」(逐字見該節);React Aria FocusScope 找仍在 DOM 的替代 | **AI 推導**(W3C 只說「合理的替代」;「同一顆在下一列」是第 2、5 條的延伸) |
| DataTable 內建「焦點所在的列被移除後接力」,清空落在表格本身(根沒有 tabindex 時補 -1)(待辦 BL-062) | 協調者 2026-11-29 定的表格列順序 + AG Grid / MUI X / react-stately 三家都內建(一手見該節) | **AI 推導**(「表格本身」照待辦 BL-062 的標題;補 tabindex -1 是做法層) |
| 可打字的 DatePicker 收起日曆後焦點回輸入框(鍵盤路線;修前掉到 body) | 2026-10-01 重建這一批時實測(基準樹同樣掉到 body)+ 本節「沒有觸發點時一律還」 | **AI 推導**(同 Range 既有做法,待辦總帳 N86) |
| AgentPanel 改名對話框:打開沒改、清空名稱時「儲存」都停用,有字才可按;空白按 Enter 照舊報「名稱不可空白」、焦點留在欄位(2026-10-01 → 11-17 曾是「空白可按、按了報錯」,已由下欄兩列取代) | form-validation.spec.md「Submit Button 狀態」第二列(更新語意:沒改停用)+ 第三列(需要填的欄位只有一個:空白停用;出處與 user 原話見該列,B13 / B13c) | **規格落地**(兩列並用照 `use-form-validation.ts` 的組合;Enter 沿用既有行為,規格未另訂) |
| 「宣告 ≠ 處理」:守門留住的那一下派送完沒有控件認領 → 重新派、照常關(不困住);可聚焦的停用滑過 / 按住也與原生停用同色;浮層表單送出成功先跳 Toast 再關、建立表單打開時回空白 | 2026-10-07 獨立驗證抓到的三個缺陷(DataTable 欄被隱藏後 Esc 關不掉對話框、consumer 蓋掉 `onKeyDown` 同樣關不掉;忙碌鈕滑過變回原本的填色;浮層表單送出成功沒有提示)+ WCAG 2.1.2 No Keyboard Trap;Toast 那一條的出處同上方「送出成功一律用 Toast」列 | **AI 推導**(待辦總帳 N64 / N68 / N69);Toast 本身是 user 2026-10-01 的裁示,「先跳再關、打開時 reset」是 AI 的落地 |
| 收起動畫不延後焦點歸還(關閉的那一刻就還、淡出中 inert、卸載時不再搬) | 2026-10-21 r1b fields 獨立複驗 N1:T11(2026-10-13)讓 Popover 收起動畫真的會播之後,Esc 後 150ms 內按 Tab 被吃掉;main 沒有收起動畫,這幾格本來是對的 | **工程修正**(回到 main 的焦點結果,只改時機;還給誰沒變) |
| 工具列整條一站 + ← → / Home / End、Tab 一下離開(`Toolbar`、`BulkActionBar`) | **user 2026-12-19 附條件同意**,逐字:「「工具列要不要一律整條只停一次 Tab，再用方向鍵切換。」這個確保符合我們一致ds設計與言且不違背世界級的設計就照你建議」(BL-633 source[8]);條件查證 = AI 研究(本檔「工具列」節) | user 拍板(附條件,條件已查證成立) |
| 工具列頭尾不繞回、少於 3 顆退回 group、裡面有輸入框或滑桿退回 group、工具列裡不放其他自己用 ← → 的控件(避不開只放一個、放最後、整個算一顆)、↑↓ 不處理(單選分段的 ↑↓ 在組裡繞,見「工具列」節) | 不繞回 = 本檔 X2 既有條文;3 顆 = APG 原文;不放 ← → 控件 = APG 原文;↑↓ = Radix 水平工具列只認 ← → | **AI 推導**(套既有條文與 APG 原文;Fluent / Radix 預設繞回是可選項的另一邊) |

本檔在 2026-09-24 那一版的規範引文皆為逐字,只記檔案路徑(上游 main 會漂移,不記行號);2026-09-25 新增的各節一律釘 commit + 行號。


## 其他節搬來的出處

「不能打字的選項清單:`Enter` 與空白鍵都是選這一項」一節:

- 來源:這句是 AI 的白話(待辦總帳 L7 第 2 條);user 2026-09-26 同意清單回覆逐字「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。
  各元件的按鍵表(`SelectMenu` / `Select` spec「A11y 預設」)只寫指標回到本節。同一條 L7 的另一句「滑鼠點到哪一格,鍵盤位置就跟到哪一格」**不在本條**:它只管表格的試算表模式(點任何格,格游標都跟過去,含唯讀格、開關格與連結格的空白),住 `components/DataTable/data-table.spec.md`「試算表模式」;2026-09-26 AI 建議、user 在「其餘建議」未另提(AI 判讀),同日 user 對寫入清單選「同意，寫入」。

「鍵盤移除接力」一節(下游回報 H15 / H19):

同一條規則原本分寫在 `combobox.spec.md`「Tag 操作 › 個別移除」、`file-upload.spec.md`「移除焦點」、`tree-view.spec.md`「列被刪掉時焦點接力」(2026-09-29,待辦總帳 N46),
實作 2026-10-01 收成 `src/lib/collection-removal-focus.ts`(待辦總帳 OE30)。2026-11-29 起這支由 root 出口,產品自組的清單用同一份。
起因是下游工作區 11-27 的兩則回報(逐字):H15「collection-removal-focus 沒有公開 export,產品端只好照規則自己寫一份(某產品 removeFocus.ts)。」;
H19「sidebar.spec.md 沒有規定「刪掉一列之後焦點去哪」,SidebarMenu 也沒實作;TreeView 已經有(848c45ea tree-view.spec.md:302 N46)。」(引文照錄;`848c45ea` 是 DS 補上的回報當時版本 = beta.150,原文沒有,釘版本免得行號被當成現況追)
工作區 2026-11-29 回覆他們那一份用在哪(交接資料夾,不在 repo;摘要):三處都是「列尾 × 直接移除一筆」—— 專案成員清單(`ul` + item-anatomy 零件,`ItemSuffix` 放 xs iconOnly ×,owner = 上方新增欄位)、
兩個收件人表格(DataTable `rowActions` 的 ×,owner = 上方搜尋 / 新增欄位);行為與下表相同,DS 公開後換掉自己那一份。
