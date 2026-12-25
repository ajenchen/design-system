# 移除逐字輸出前抽出的原話

2026-12-22 移除 9 份審查時的逐字輸出(約 11.2 MB,沒有程式讀)。全文在 git 紀錄:`git show v0.1.0-beta.167:<下面的檔名>`(行號相同)。
這裡收的是**只剩在那 9 份裡**的句子,逐字抄出、沒有改字。抽法:前文提到 user 的中文引文,跟其餘追蹤的文字檔逐句比對後,留下別處沒有的。2026-12-22 規格核對後重抽一次:改看整列與前兩列有沒有提到 user,同一列用「+」「vs」或頓號串接的每一句都比,補上第一次漏的句子。英文原話仍可能漏抽,要找就看上面的全文。

## 讀起來是 user 原話的

- 「你確定你這次deep audit cross codex都有按照規矩來執行？全盤照規矩執行？」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B1-date.txt:15`;前文:User verbatim 2026-06-05:
- 「全盤檢查避免下次又改壞或是偏移」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:693`;前文:/combobox.tsx:31: * Why `extends SelectMenuOption`(per user
- 「照你跟codex有共識的最佳建議做」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:9382`;前文:26 // 2026-05-15 H1 root cause fix(user #1 verbatim 拍板
- 「Field 沒撐滿 cell, 比沒改之前還糟糕一百萬倍」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:9509`;前文:153 // user production 報
- 「決策四你他媽仔細給我確認到底該retire的是否真的該retire還是應該結構性保留,請全盤檢查,然後確認之後請下次不要再煩我,尤其是Palette tier」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B4-controls.txt:13359`;前文:**Foundational context**(2026-05-21 codify per user verbatim
- 「我就是只有看到只有右邊被蓋掉,上面下面左邊都會露出 cell 的邊框」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B5-field.txt:4408`;前文:296 // User 並指出我視覺分析又錯:
- 「多選的方式應該也是要跟 menu 一樣是出現 checkbox」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:6498`;前文:962 * 2026-05-26 SSOT lock(user explicit
- 「圖一 後綴應該是 inline action」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:7406`;前文:416 * Inline action slot(2026-05-21 v3 加,per user
- 「只有 inline action 能觸發選單,menu 對齊 inline action」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:8149`;前文:213 — 完全對齊 user AR:
- 「Claude 會知道引導 user 完成環境建置嗎?」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B7-feedback.txt:536`;前文:d 分享 4 斷點)+ 禁推薦 Identity(已 deprecated)段。錨例:2026-05-26 user 抓
- 「我認同這一個方向,然後預設emphasis」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B7-feedback.txt:11224`;前文:132 * 2026-05-21 v12 — pressed visual tone(per user
- 「push main 後所有 repo 都能獲得更新」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B8-crosscut.txt:225`;前文:5.5 **SSOT propagation gate**(2026-05-26 加 per user verbatim
- 「我說 push main 時,應該就一切要自動弄得完整弄得好」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B8-crosscut.txt:225`;前文:r 再問也不需 user 再確認(2026-06-02 user directive Option A verbatim
- 「primary-header mode 的 sidebar toggle 應該只放在 primary header 才對」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B8-crosscut.txt:10175`;前文:elpers.tsx:186: * 是否含 SidebarTrigger(2026-05-21 加 per user
- 「請你先仔細查詢並研究世界級的設計,看怎樣寫能符合且也符合我們一致的設計語言包括ssot」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:19`;前文:## User 原話(verbatim,本 session) >
- 「完整深度進階稽核整個 design system」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:824`;前文: M31 dual-track + 用戶 2026-05-18 directive(verbatim): 16 17 >
- 「codex 跑相同的完整深度進階稽核」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:824`;前文:-18 directive(verbatim): 16 17 > 「完整深度進階稽核整個 design system」+
- 「跟 codex 討論辯論出共識」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:824`;前文:m): 16 17 > 「完整深度進階稽核整個 design system」+「codex 跑相同的完整深度進階稽核」+
- 「SSOT-UI/UX 增刪改需要用中文具體人話言簡意賅地講給我聽讓我判斷決策,其他的決策基本上就是不以省工為前提...自主自動自發地做到完整、完美」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:824`;前文:階稽核整個 design system」+「codex 跑相同的完整深度進階稽核」+「跟 codex 討論辯論出共識」+
- 「為啥這裡不能是下個 session」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:1598`;前文:stop hook fire 12+ 次 → 我每 reply 自動 hedge → user 多次糾正「沒理由不做」
- 「你是可以跟 codex 辯論的,請你們彼此據理力爭,但要有依據,所以都要各自熟讀所有檔案」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2794`;前文:**Why**:user verbatim「你跟 codex 都要各自驗證過並視覺稽核過,最後你整合出完美完整的版本」+
- 「真的他媽超誇張,每次問題丟給你你都解決半天還容易解決不了,然後丟給 codex 就一次到位,到底要怎麼自動改進你自己?」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2821`;前文:35 **Why**: User verbatim
- 「你不是應該自己跑一次 knowledge-prune 或是同樣的流程再去跟他比對結果嗎,看哪邊值得參考哪邊不值得參考,這是你的工作流程吧?我以後在每個 session 都希望你是這樣跟他合作的,你自己會有一版,他也會有,最後你負責比稿,取優點去缺點然後再給出一個最佳方案,各方面的協作都是這樣,你不只是一個守門員,我就是要有 2nd opinion 的機制來監督」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2836`;前文:48 ## User 拍板 directive 49 50 >
- 「在 chatgpt.com/codex 看不到我發的 briefs」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2893`;前文:107 **投遞成功率**(trigger:user
- 「第六題你講不清楚我哪知道要怎麼回答？你以後可以講具體明確一點不要浪費我時間嗎？」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:3003`;前文:7 User 糾正:
- 「新增稽核項目/流程要同步」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:6918`;前文:overageGaps=2，兩個 hook invariant 沒對應到 audit dim。這直接關聯 user 原話
- 「任何稽核相關的流程,請你務必確保下次不會再犯錯並按規則執行流程」「deep-audit-cross-codex應該要確保其中的 design system deep audit 跟 design-system-audit deep 是ssot,對吧？」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:19`;前文:## User 原話(verbatim,本 session)
- 「當我增刪改了任何稽核項目,這些skill相關的稽核都應該同步增刪改才對？」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:19`;前文:## User 原話(verbatim,本 session)
- 「」「我要拍板什麼你他媽到底何時才真的能夠自動講清楚中文具體言簡意賅的人話？」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:19`;前文:## User 原話(verbatim,本 session)
- 「」「我不是老早就跟你說過要我決策前請先基於我們所有的檔案包括設計原則包括ssot包括所有實作代碼,自主自動驗證這些問題是否真的是問題,是問題的話才需要以中文具體人話言簡意賅地講給我聽讓我判斷」」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:19`;前文:## User 原話(verbatim,本 session)
- 「我以後在每個 session 都希望你是這樣跟他合作的,你自己會有一版,他也會有,最後你負責比稿,取優點去缺點然後再給出一個最佳方案,各方面的協作都是這樣,你不只是一個守門員,我就是要有 2nd opinion 的機制來監督」「以確保產出品質是有保障且完全不打折且要完美且要符合世界級的設計且要符合我們一致的設計語言和 SSOT 為前提,**不以省工為前提**」」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2836`;前文:49
- 「之前他媽都在偷懶?」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:158`;前文:**2026-05-30 anchor(user verbatim 質問
- 「避免下次再度偏移」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:2299`;前文:PeoplePicker SSOT drift guard(2026-05-15 user verbatim
- 「圖二/圖三 同 180px 不同 length 不同 visible — 跟 user 一開始抓的問題一模一樣」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:4021`;前文:(前一列)比稿 consensus,user verbatim
- 「tag 應該要判斷所在空間最多可以呈現幾個tag(包括＋n)去自動判斷何時要變成+n」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:4071`;前文:(前一列)2026-05-18 F2 sync(per user verbatim「modifying 修好 PeoplePicker stack 後改壞 Combobox tag display」 +
- 「修了一百次還沒好」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:4739`;前文:(前一列)比稿 consensus,user verbatim
- 「白癡 被 codex 牽著走」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B5-field.txt:59`;前文:**Issue 8 cell border**(2026-05-10):… → user
- 「決策ㄧ照你建議做」
  - 出處:`.claude/logs/deep-audit-2026-06-05/codex-B7-feedback.txt:11472`;前文:2026-05-23 deep-audit Phase A.4 Decision 1(user verbatim
- 「**這應該在 infra 要強迫你們整合彼此結論之前有此 mindset**,避免你完全被 codex 的錯誤解法牽著走」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2794`;前文:**Why**:user verbatim「你跟 codex 都要各自驗證過…」+「你是可以跟 codex 辯論的…」+(這兩句別處還有)
- 「"這個怎麼做世界級或是比幾個版本,給我幾個方案"這句話我很常說,但其實不是要你執行這個 skill」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2980`;前文:User corrected twice: 1. 第一次:
- 「"比幾個版本" 可能也太籠統」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2981`;前文:User corrected twice: 2. 第二次(同 session 後):
- 「為啥這裡不能是下個 session」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:1598`;前文:2026-05-13 本 session:… → user 多次糾正「沒理由不做」
- 「擔憂是什麼」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:1598`;前文:同上一句
- 「不是只有我說 push 到 main 才真的會 push 到 main 嗎」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:7005`;前文:起因 user verbatim 2026-05-17
- 「我要 codex 完全深度評估給完整 2nd opinion」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2887`;前文:2026-05-07 batch updates … **Deep brief 強制**(trigger:
- 「都自動排程,但你也要自主記起來」
  - 出處:`governance/planning/2026-05-18-phaseB-codex-reply.md:2900`;前文:**Brief queue 自主追蹤**(trigger:

## 轉述、片段或 AI 的描述

- 「逐個 click 滿 6」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3555`;前文寫「user 抓」)
- 「取消全選→再全選」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3555`;前文寫「user 抓」)
- 「全選 vs 逐個勾 result 不同」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3569`;前文寫「user 抓」)
- 「圖一 tabs 圖示混用」(`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:1692`;前文寫「user 抓」)
- 「icon-only Button icon 都用 neutral-9,只有 dismiss 用 45%」(`.claude/logs/deep-audit-2026-06-05/codex-B1-date.txt:491`)
- 「User 需要看本月會議 / 行程 / 截止日」(`.claude/logs/deep-audit-2026-06-05/codex-B1-date.txt:3824`)
- 「modifying 修好 PeoplePicker stack 後改壞 Combobox tag display」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:755`)
- 「dropdown 隨時可開,讀取在 panel 中間 CircularProgress」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:2664`)
- 「single mode 有 avatar / multi mode 沒 avatar」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3521`)
- 「全選 vs 逐個勾 result 不同」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3661`)
- 「tag 過長 / 過多會先全顯再變 +N 閃動」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3672`)
- 「display overflow 有 avatar / edit 無」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3722`)
- 「單人選取時 Tag 越界蓋 indicator」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:3835`)
- 「未選 → placeholder 顯示請選擇之類」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:4231`)
- 「placeholder 文字 wrap multi-line」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:4244`)
- 「placeholder 直接被截掉沒 ellipsis」(`.claude/logs/deep-audit-2026-06-05/codex-B2-select.txt:4715`)
- 「sm/md 3.5 vs lg 2.5 看不出差別」(`.claude/logs/deep-audit-2026-06-05/codex-B4-controls.txt:4264`)
- 「這是 overflow 工具」(`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:260`)
- 「multi 已有 checkbox 強信號,text 不該再變色」(`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:6468`)
- 「同一張圖每次切過來尺寸不一致」(`.claude/logs/deep-audit-2026-06-05/codex-B6-radix-recent.txt:8973`)
- 「Coachmark = 320px 說明卡」(`.claude/logs/deep-audit-2026-06-05/codex-B7-feedback.txt:1114`)
- 「next 之後 popover 消失」(`.claude/logs/deep-audit-2026-06-05/codex-B7-feedback.txt:6085`)
- 「拿掉 fixed 320px 讓 resize window 測 RWD」(`.claude/logs/deep-audit-2026-06-05/codex-B8-crosscut.txt:7328`)
- 「我選了 50 個再 filter 出 status=error 子集 batch action」(`.claude/logs/deep-audit-2026-06-05/codex-B8-crosscut.txt:10463`)
- 「AppShell 不該 customize Sidebar」(`.claude/logs/deep-audit-2026-06-05/codex-B8-crosscut.txt:12745`)
- 「你直接看 user 原話該怎麼解讀」(`governance/planning/2026-05-18-phaseB-codex-reply.md:117`)
- 「push / OK / 好 / 合 main」(`governance/planning/2026-05-18-phaseB-codex-reply.md:714`)
- 「跑深度稽核 + codex 比稿」(`governance/planning/2026-05-18-phaseB-codex-reply.md:828`)
- 「完整盤查 with codex」(`governance/planning/2026-05-18-phaseB-codex-reply.md:828`)
- 「Phase A 完成,N 項 SSOT-UI/UX 等你拍板」(`governance/planning/2026-05-18-phaseB-codex-reply.md:902`)
- 「<user 原文 quote,中英符號圖文全保>」(`governance/planning/2026-05-18-phaseB-codex-reply.md:918`)
- 「跟 codex 討論 / 比稿 / 辯論 / dual-track」(`governance/planning/2026-05-18-phaseB-codex-reply.md:1597`)
- 「真理由必具體 deliverable 否則 continue work」(`governance/planning/2026-05-18-phaseB-codex-reply.md:1598`)
- 「SSOT integrity / 下次不再犯」(`governance/planning/2026-05-18-phaseB-codex-reply.md:12930`)
- 「placeholder 直接被截掉沒有變...」(`.claude/logs/deep-audit-2026-06-05/codex-B5-field.txt:4355`)

## Bug H:Windows 上表格捲軸有一半超出圓角外框

來源:`governance/planning/2026-05-18-phaseB-codex-reply.md` 第 2500 行起,原文是當時的 memory 檔 `project_bug_h_windows_scrollbar_2026_05_08.md`。現在由 `scripts/gates/browser/data-table-scrollbar-visibility.mjs` 量。

````md
---
name: Bug H — Windows scrollbar overflow（DataTable rounded outer + native scrollbar mask）
description: PR #7 codex 討論結論 + 2026-04-30 interim CSS parity 落地 + 完整 ScrollArea 遷移仍 deferred(post-v1 RFC,需 dual-track 評估 7 個 architectural concern)
type: project
---

# Bug H — Windows DataTable scrollbar 一半溢出 rounded outer

**狀態**：interim fix landed,full migration deferred(本 entry 是被遺忘的 deferred decision tracker)
**第一次討論**：PR #7 codex thread(2026-04-30 ish)
**Why this exists**：之前 codex 討論完只 ship interim,沒人 codify「ScrollArea migration 還欠」進 memory → 這次 user 第 2 次提才挖出來。M14 violation,本 entry 補。

## Symptom（user-reported）
Windows Chromium：DataTable 水平 + 垂直 scrollbar 各有一半超出 `rounded-md overflow-hidden` outer 範圍,V/H corner 顯系統灰格(跟 table surface 不一致)。macOS overlay scrollbar(0px)看不到 → 跨 OS 不一致。

## Root cause（codex confirmed,2026-04-30 PR #7 thread）
1. **Primary**：rounded ancestor clip(`overflow-hidden`)+ native scrollbar corner rendering on child scroller(Windows persistent bars)
2. **Secondary**：H-only customization(10px)vs V default width(~17px Windows)→ asymmetric chrome
3. **Not primary**：generic box-sizing interaction

## Interim fix landed（v15.13,`data-table.css` lines 26-72）
- V scrollbar customize width=10px(對稱 H)
- `::-webkit-scrollbar-corner` themed neutral-2(消 Windows default 灰)
- Firefox `scrollbar-width: thin` + `scrollbar-color`
- 2026-04-30 關鍵 scope fix：限 `:horizontal` only,V 軸跟 native auto-show
- Wired up：`globals.css:9` import + `data-table.tsx:1885` set `data-datatable-hscroll`

**對齊**：AG Grid theme-level scrollbar customization / MUI DataGrid scrollbar override / Polaris IndexTable native+CSS pattern(world-class native+CSS 派,非 ScrollArea 派)

## Why NOT ScrollArea migration（記在 `data-table.spec.md:249`）
DataTable 是 AG-Grid 派 3-region synced scroll(left-pinned overflow:hidden / center-body overflow-x-auto + overflow-y-auto / right-pinned overflow:hidden)。Radix ScrollArea = single viewport contract,**不支援多 viewport synced scroll API**。User PR #7 列了 7 個 architectural concern(C1-C7)送 codex 評估,結論:遷移風險高 → 留 native + CSS parity。

## Deferred — post-v1 RFC（**未啟動**,本 entry 提醒）
完整 ScrollArea-based 重構是 spec 標的「post-v1 tech debt」(`data-table.spec.md:251`),需要 codex dual-track 評估:
1. C1 multi-viewport synced scroll(left/right pinned 跟 ScrollArea 內部 viewport)
2. C2 TanStack Virtual `getScrollElement` contract 兼容 Radix viewport ref?
3. C3 centerHeader↔body H scroll JS sync 在 Radix wrapper 內仍 work?
4. C4 H scrollbar always-visible canonical(AR44)vs Radix fade-in
5. C5 cell inline-edit popover anchor 在 ScrollArea viewport 內定位是否破?
6. C6 DragOverlay portal Z-stack vs ScrollArea mask
7. C7 future cell range-select drag vs ScrollArea event capture

## Trigger to revisit
- User 再提 Windows scrollbar 不滿意
- Future feature(cell range select / column resize 重做)順道升級
- 季度 audit Phase 4.5(`/design-system-audit --deep` Phase F self-improvement)

## 為何 user 這次再提
Interim fix 也許還沒完全消除偏移(我猜:10px 仍跨過圓角,只是不那麼明顯),或截圖跟 spec 視覺差異 user 仍可感。**下一步**：跑 Windows VM(or 請 user 給 Windows 截圖)visual verify 現狀 → decide:(a) interim 再加強(eg. 加 inner padding 抵 scrollbar 寬度),(b) 啟動 ScrollArea full RFC,(c) 接受現狀 + 文件化 known limitation。
````

## 第二批:16 份已結案、沒有執行或指引讀者的計畫與派工單

2026-12-22 移除。全文:`git show v0.1.0-beta.167:governance/planning/<檔名>`。下面是各檔裡 user 原話那一節與引到 user 原話的行,**逐字抄出**(含當時寫的人加的說明);沒有列到的檔 = 沒有原話。

### `2026-05-18-phaseB-codex-brief.md`

- 第 6 行:「請你先仔細查詢並研究世界級的設計,看怎樣寫能符合且也符合我們一致的設計語言包括ssot」
- 第 8 行:「不是跟你講過很多次了？？？？到底為何依然屢勸不聽？任何稽核相關的流程,請你務必確保下次不會再犯錯並按規則執行流程」
- 第 10 行:「deep-audit-cross-codex應該要確保其中的 design system deep audit 跟 design-system-audit deep 是ssot,對吧？當我增刪改了任何稽核項目,這些skill相關的稽核都應該同步增刪改才對？」
- 第 12 行:「我要拍板什麼你他媽到底何時才真的能夠自動講清楚中文具體言簡意賅的人話？」
- 第 14 行:「我不是老早就跟你說過要我決策前請先基於我們所有的檔案包括設計原則包括ssot包括所有實作代碼,自主自動驗證這些問題是否真的是問題,是問題的話才需要以中文具體人話言簡意賅地講給我聽讓我判斷」
- 第 16 行:User 在本 session 反覆強調:
- 第 17 行:1. SSOT integrity(audit skill ↔ design-system-audit dim list 必須 SSOT 同步)
- 第 18 行:2. Pre-ASK self-verify(propose 給 user 前必先 grep verify problem 真存在)
- 第 19 行:3. 中文人話 propose(SSOT-UI/UX 才 ASK)/ 其他自主完整完美
- 第 104 行:User 原話可能跟我 paraphrase 不同。請以「你直接看 user 原話該怎麼解讀」為主,

### `2026-09-04-agent-fab-hit-area-brief.md`

- 第 6 行:小fab又變難按了啊，按鈕視覺跟點擊範圍完全沒有對應起來啊，照理說 hover 會出現 tooltip 時
- 第 7 行:都應該要可以點擊打開 panel，但目前事實就不是如此，這個問題修了一百次還修不好
- 第 9 行:之前同一題的原話(2026-09-03):
- 第 11 行:最早我提出的問題其實是觸控範圍並沒有涵蓋所有視覺範圍，所以其實只要觸控範圍跟視覺範圍
- 第 12 行:是對齊的話，此問題就解決了
- 第 55–56 行:使用者的原始要求是「觸控範圍涵蓋所有視覺範圍」。

### `codex-brief-2026-05-15-placeholder-overflow.md`

- 第 10 行:「**圖一**,為何people picker包括單人(placeholder直接被截掉沒有變...,如左圖)和多人（placeholder 直接越界超出cell,如右圖）這些placeholder沒有恰當的ellipsis?**是否其他地方也有一樣的問題？**」
- 第 12 行:「**圖二**,overflow的偵測是否有bug,為何明明同一個cell,但overflow的時機卻不一樣？有時候第二個就overflow,有時候第三個才overflow?」
- 第 14 行:「上述兩個問題**之前就提過了**,你真的有發現root cause嗎？？感覺你只是改冰山一角,才會讓問題沒有全面被解決？」
- 第 16 行:**Image 1 LEFT**(user 描述為「單人 placeholder 直接被截掉沒有變...」):PeoplePicker single mode trigger value `Bob Christopher C` 截到 `C` 後直接斷,**沒有 ellipsis dots**。Trigger cell 視覺位於 DataTable assignee 欄。
- 第 18 行:**Image 1 RIGHT / Image 2**:PeoplePicker multi stack mode trigger 顯示 `+2` avatar overflow chip。Dropdown 已開,顯示完整 person list(checkbox + avatar + name + Sales|Tokyo|EMP-1001 fields)。User 說 placeholder 越界超出 cell — 看起來指**dropdown menu width 超出 trigger cell 寬度**(menu 是 anchor-width 還是 content-width?待確認)。
- 第 85 行:1. **獨立讀 user 原話**(verbatim §1)— 你對「placeholder 直接被截掉沒有變...」「placeholder 直接越界超出 cell」「overflow 偵測時機不一樣」的 first-principles 解讀是?
- 第 89 行:- 特別注意 user 強調的「**之前就提過了**」「**root cause**」「**只是改冰山一角**」「**是否其他地方也有一樣的問題**」— 這暗示 M10 系統性 + 上游 invariant,不是 surgical 改一處

### `codex-brief-2026-05-29-infra-audit.md`

- 第 5 行:「你應該要確保任何infra包括各種Claude.md,skills,hooks等在ds repo,template repo,fork template的repo,都能正常順利如預期的運作達到預期的效果,且流程都正確無誤，且該維持SSOT的部分又能完全維持吧？,全盤仔細給我確認這件事並自動驗證到完美,同時也請codex幫你驗證，你要仔細查證codex的驗證結果並看哪些真的該改就全部弄到完美
- 第 7 行:確保環境建置可以全雲端,該自動化的就自動化,真的無法自動化的要有具體的言簡意賅的中文明確引導,你要自動驗證到正確,確保環境建置沒問題
- 第 9 行:Codespaces是什麼東西？我們現在ds repo有用？」

### `codex-brief-comprehensive-audit-2026-05-17.md`

- 第 6 行:「請codex先讀完我們的所有檔案和設計原則根據我們深層完整進階的設計系統稽核的流程，完完整整的稽核一次，要完整不要只是抽樣，然後整理出一份修正報告，你可以跟他討論和辯論，看最終的修改共識是什麼，基本上只有會影響SSOT的UI/UX的增刪改需要用中文具體人話言簡意賅地講給我聽讓我判斷決策，其他的決策基本上就是不以省工為前提，以確保程式碼或設計原則夠言簡意賅、夠有效率、效能夠好、夠能夠維護SSOT、夠易懂、夠好維護、夠好管理、夠好擴充、夠符合世界級的設計、夠符合我們一致的設計語言為目標，依此為前提來照你的建議來自主自動自發地做到完整、完美」

### `codex-brief-header-canonical-2026-05-17.md`

- 第 6 行:近 3 turn user 連續 verbatim quotes:
- 第 8 行:**Turn N-2**:「我認為有tabs的header的下底線不應該由tabs畫才對，應該header自己畫吧？所以應該是要拿掉原本tabs下方會有的底線？你仔細研究看這樣對不對 另外要確認一下世界級的設計怎麼分類各種尺寸tabs的用途，如圖一所示的情境分類是否合理？ 但你還是要確保兩種header的SSOT是連動的吧？避免改了A處結果B處偏移」
- 第 10 行:**Turn N-1**:「『注意:WebFetch 對 Material 3 / Primer / Polaris 都拿不到 detail(403 / 稀薄)— 上述世界級對照是 general knowledge,不是 cited evidence(M22 retract marker)。如果你要 hard commitment,我需要看 screenshot 你提供的真實 Notion/Figma/Linear app 截圖驗證。』怎麼可能拿不到？那ant design 和arco design 呢」+「我傾向類似這個做法，然後lg的定義應該其實很明確，就是當獨立存在的tabs要直接取代header用的，所以才會讓高度基本上都是跟page chrome header 對齊?應該是這樣吧」+「反正我認為你先踏實的把所有世界級的設計都如實抓下來研究，確認你的論述都沒問題的話，那就照你建議做」
- 第 12 行:**Turn N(本次)**:「你跟codex先比稿，討論並辯論，給我最佳解讓我評估，但要確保SSOT的UI/UX是要如我們所定義的」
- 第 62 行:1. **Q1 Border ownership**:user 直覺「header 自己畫,拿掉 tabs 底線」— 是 reject A 方向?還是 user 在表達「視覺上 header 應 own border」但實作可走 A?你的獨立判斷?
- 第 63 行:2. **Q2 Tabs size 階梯**:user 明確「lg = 獨立 tabs 取代 header,高度 = chrome-header-height」— 這個 use case 在世界級 DS 真的存在嗎?有 anchor app 案例?

### `codex-brief-header-phase2-verify-2026-05-17.md`

- 第 6 行:「所有任務都要做完，不要留任何待辦，然後做完之後你和codex要各自檢驗包括截圖視覺稽核」
- 第 8 行:「你和codex 的共識馬不停蹄的做完」+「1. B 2. B 3. B」(approve all 3 decisions)
- 第 64 行:- 有沒有任何 user verbatim「不要留任何待辦」我漏的(W2 padding align 我有沒有真 codify 進 ChromeHeader?還是只在 spec.md?)

### `codex-phase-b-brief-2026-05-21.md`

- 第 7 行:Deep audit cross codex
- 第 11 行:完整深度進階稽核整個 design system + codex 跑相同的完整深度進階稽核 + 跟 codex 討論辯論出共識
- 第 12 行:+ SSOT-UI/UX 增刪改需要用中文具體人話言簡意賅地講給我判斷決策
- 第 13 行:+ 其他的決策基本上就是不以省工為前提...自主自動自發地做到完整、完美
- 第 17 行:都給我做到好
- 第 21 行:決策一改leading compact不會影響badge高度的話就改，反正要確保badge高度不變
- 第 22 行:決策二照妳建議
- 第 23 行:決策三照妳建議，另外解釋uncontolled和controlled具體是什麼
- 第 24 行:決策四你他媽仔細給我確認到底該retire的是否真的該retire還是應該結構性保留，請全盤檢查，然後確認之後請下次不要再煩我，尤其是Palette tier
- 第 28 行:跑 codex 比稿
- 第 134 行:5. **M34 hook regex 廣度**:現在的 regex 是否仍有 user 同類寫法被漏(eg. 「OK 拍 D1 D3」/「3 個都做」/「先 D1 後其他」等可能 user 未來會寫的 approval 寫法)?

### `ds-i18n-refactor.md.completed.20260424.md`

- 第 7 行:**Future Route B trigger**(若要升級 i18n Provider): user 說「升級到 i18n Provider / DS 要發 npm package」

### `phase-5-6-product-workspace-setup.md`

- 第 33 行:下次 session user 講「開 product-workspace template」→ Claude 可協助:

### `r4-bodymaxheight-stepping.md`

- 第 17 行:切 Storybook story:`大量資料`(layout=`centered`)→ `WithBulkActions`(layout=`fullscreen`)時,DataTable 的 `bodyMaxHeight` state 從 0→242px 以 **+2px/frame** 連續成長 ~2 秒(**121 次 setState**),user 視覺看到「table 從矮慢慢長高」動畫。

### `team-distribution-roadmap.md`

- 第 7 行:**Trigger to start**: user 說「開始 team distribution setup / Phase 1 開做 / 拆 npm package」
- 第 47 行:| 同 repo + CODEOWNERS only | User 要 hard isolation(「他們不能改」),local edit 仍可改不接受 |
- 第 118 行:- Tooling 決策已落地:**vite build --lib(decision A2)** + **npm workspaces(decision B1)** per user 2026-05-22 verbatim「照你建議做」+「我要世界級的」
- 第 247 行:User 完成上述後回 Claude session 講「Phase 5 開做 / 開做 product-workspace boilerplate」→ Claude 走 pickup contract 生 boilerplate(per handoff doc)。
- 第 317–324 行:User 在 session 內逐 step 詰問 + 我答對齊 world-class benchmark:「他們完全不能改 DS」「Claude 技能 + 自動化要跟著」「他們也用 Storybook 看成果 + 我的 addons」「他們有共編場景」「無痛升級」「我幫他們建 repo 統一」
- 第 335 行:4. ✅ Confirm with user 「Phase Y 接續開做」
- 第 379 行:**Status**: **✅ DONE 2026-05-23 same day**(per user verbatim「做到完美啊」+「該做完的就都做完」trigger撤回 deferred):
