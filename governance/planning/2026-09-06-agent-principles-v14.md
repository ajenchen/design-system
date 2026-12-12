<!-- Authority/status: governance/planning/registry.json -->
# Agent 原則 v14(定稿 2026-09-06)—— **唯一權威**

> **本檔狀態**:v14 是 agent 相關工作的**唯一權威**。
> `governance/planning/2026-08-11-agent-ui-panel-spec.md` 已判定整份過時,**不得引用**。
>
## 2026-10-14 補記:「寬螢幕 / 窄螢幕」改由 AppShell 版面規則決定(下方原文不改,與本節衝突處以本節為準)

> user 2026-10-14 的 AppShell 版面規格(逐字收錄 `governance/planning/2026-10-14-app-shell-layout-user-spec.md`,下稱 U / D)取代本檔的斷點用語。規則唯一住所 = `packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」。
> - 「寬螢幕(並排)/ 窄螢幕(蓋板、抽屜)」→ **AI agent 並排 / 浮層**,每次用各區最小寬現算(U:20-24),沒有 960(2026-09-09)、1080 等固定門檻;「版面由斷點決定」(本檔「本輪關鍵的一刀」)改讀作「版面由各區最小寬度累加決定」。內容資格由 URL 決定這一半不變。
> - 浮層寬度:「左留視窗內距、撐滿宿主」→ 照寬度紀錄、可拖,另一側至少留 48px(U:55-62)。
> - 條 B 末句(從 agent 導向宿主 → agent 收成入口鈕)**保留**,改讀作「浮層時」—— AI 建議、user 以 D:10「其他app shell 我沒意見的部分確保符合我們一致的設計語言且不違背世界級的設計,就照你建議做」核准(D:23)。
> - 條 E 的開關改變多一種(摘要,原文見 U:12):使用者主動要求 Right panel 顯示內容時,若 Main、Right panel 當前內容與已開啟 AI agent 的最小寬度合計超過版面寬,關閉 AI agent。
> - Esc:浮層時關閉 AI agent(先關裡面最內層),並排時不關(AI 建議,D:22 核准)。來源總帳 2026-09-16 列「Esc 不關面板…斷點 960 與並排態不變」、2026-09-09 總帳「上一頁不收成」列的依據「Esc 永遠不關面板」自本日起失效;上一頁不收 agent 的結論不變,依據改寫見 `agent-panel.spec.md`「浮層時從代理導向 Main」。
> - 推導表與「曾經的待決題」裡的「窄螢幕」一律讀作「AI agent 為浮層時」;落地差距 3 的「容器基準斷點 … 改 960」由本節取代。

## 2026-09-08 補記(落地本檔的原因)—— 失誤根因

> v14 定稿後只存在於一個 scratchpad 的 HTML 檔,
> **repo 內沒有任何副本**。於是 2026-09-08 我回頭處理三個落地差距的第一項時,
> repo 能告訴我的只有「8/11 規格整份過時、不得引用」,取代它的權威讀不到 ——
> 我因此把**已定案**的「有 URL 的 modal 要能與 agent 同時使用」重新寫成「待 user 拍板的產品題」。
> user 原話:「這個他媽不就一開始就定義好的?…那不就表示你都在亂做?沒照原則做?」
> `governance/memory/project_agent_ui_draft_model.md` 早就警告過這個風險逐字:
> 「最大風險是(a)細節散失回 scratchpad/對話」。**權威不落地,就等於不存在。**

## 你的原文(本頁權威)

> Agent 可以讓使用者開啟的內容,本質上都應該是 URL,URL 會分成「外部連結」(另開新視窗)以及「內部連結」
> 所有從 Agent 點開的內部連結(包括頁面和 Modal),都會在同頁面直接跳轉,**但 Agent 保持不動**。
> 換言之,所有內部連結的內容都能夠與 agent 同時運作。
> 只有開啟那些「沒有 URL 的 modal」才會整個蓋住 agent,沒有 URL 的 modal 是無法跟 agent 同時使用的,
> 所以,**URL 變得像是一種註冊器**,用來註冊「哪些內容可以跟 Agent 同時並行使用」

**本輪關鍵的一刀**:「能同時運作」是**內容的資格**(哪些內容有資格跟 agent 並存),
**不是版面的承諾**(當下擺不擺得下)。資格由 URL 決定、恆成立;版面由斷點決定。
所以「窄螢幕不得兩邊都能用」不是替原則開例外 —— 它本來就屬於另一條。

## 七條原則

每條各管一件事,不能互相推出,沒有一句在別處換句話說。

| 編號 | 管什麼 | 條文 |
|---|---|---|
| **A** | 內容資格 | agent 提供開啟的內容須能以 URL 定位。內部內容以**自己的** URL 取得協作資格;**沒有 URL 的 Modal 阻擋其餘介面,包含 agent。** |
| **B** | 呈現 | agent 開啟且無全域阻擋時,**寬螢幕**讓具資格的內容與 agent **並列可操作**;**窄螢幕**以抽屜覆蓋宿主(左留視窗內距 `--layout-space-viewport-inset`、底下鋪遮罩;**點遮罩關閉面板**,2026-09-17 取代 09-16 的「點了不關」,見「來源總帳」),宿主暫不可操作;**窄螢幕下從 agent 導向宿主的動作(內部連結、有 URL 的 Modal、確認前往)讓 agent 收成入口鈕、宿主顯示目標**(2026-09-09,見「來源總帳」)。 |
| **C** | 導航 | 外部連結另開分頁;內部連結在目前分頁更新宿主,達成 URL 指定的內容、狀態與位置。只有這些要求**全都已經滿足**,才不動作。 |
| **D** | 連結責任 | agent 只提供系統查回或確認過的可點網址;自行生成而未經確認的顯示為純文字。目的內容的識別、存在與存取權限,由負責該內容的宿主判定。 |
| **E** | 持續使用 | **同次進入宿主期間**,agent 開關只由你明確的開關操作、以及條 B 窄螢幕的收成改變。導航、開合、遮擋與尺寸變化,不重設對話、草稿或閱讀位置,也不因此停止已開始的回覆。 |
| **F** | 生命週期 | 各分頁的 agent 工作狀態彼此獨立。初次進入、重新整理、新開分頁,**以及原分頁離開宿主後返回**,均重新初始化為關閉的新對話。 |
| **G** | 網址邊界 | 宿主 URL 只定位宿主內容,不攜帶也不還原 agent 的工作狀態。 |

**拿掉的東西**(全部不進原則):fab 當許可宣告、許可撤回與恢復、「不請自來的不准蓋板」、
「點連結先讓開」(指寬螢幕;窄螢幕的收成是 2026-09-09 補進條 B 的,不是被拿掉的那個)、以及「就是這一頁」那個精確文案。

## 推導測試 · 26 題(全部只有唯一答案;2026-09-09 加兩列背景位置、改寫四列窄螢幕並新增一列)

| 情境 | 答案 | 靠哪條 |
|---|---|---|
| 寬螢幕(並排),agent 點內部另一頁 | 宿主切頁;agent 維持開啟,工作狀態保留 | B·C·E |
| **窄螢幕(蓋板),agent 點內部另一頁** | **agent 收成入口鈕,宿主顯示目的頁**;對話、草稿、閱讀位置保留 | B·C·E |
| **寬螢幕,開有 URL 的 Modal,上面沒有 fab** | **Modal 與 agent 可並行操作** | A·B |
| 開啟 agent 之後 fab 消失 | agent 繼續開著 —— 入口消失不改變資格 | A·E |
| **窄螢幕,agent 點有 URL 的 Modal** | 宿主開啟 Modal;**agent 收成入口鈕,Modal 顯露可操作**;agent 工作狀態保留 | A·B·C·E |
| 接上題,點入口鈕重開 agent | 抽屜蓋回宿主,Modal 在它後方暫時不可操作;再按 × 收起 → Modal 顯露 | B·E |
| **窄螢幕,內部導航觸發沒有 URL 的未存檔確認框** | **確認框覆蓋並阻擋 agent**;導航等待確認,回覆不因被遮住而停止 | A·D·E |
| 接上題,按取消 | 留在原內容;確認框消失,原 agent 抽屜仍開著 | A·C·E |
| 接上題,按確認前往 | 宿主完成導航;寬螢幕 agent 維持開啟,**窄螢幕 agent 收成入口鈕、目的內容顯露** | B·C·E |
| **寬螢幕,URL Modal 上再開沒 URL 的刪除確認,然後取消** | **確認期間只操作確認框;取消後 Modal 與 agent 恢復並行** | A·B·E |
| agent 開著,寬 → 窄 → 寬 | 並列 → 覆蓋抽屜(左留內距 + 遮罩)→ 並列;對話、草稿、閱讀位置都不重設 | B·E |
| 窄螢幕主動關閉 agent,再拉寬 | 仍然關著;進行中的回覆不因關閉而停止 | E |
| 沒 URL 的確認框還沒關,窄 → 寬 | 確認框繼續阻擋 agent;拉寬不解除阻擋 | A·B·E |
| 同分頁在宿主內按上一頁 / 下一頁 | 宿主依歷史導航;agent 工作狀態保留(蓋板下**不**收成:上一頁不是 agent 內的動作 —— AI 推導,2026-09-29 依據補齊,見來源總帳) | C·E |
| agent 點外部連結,再回到原分頁 | 外站在新分頁;原分頁沒離開宿主,agent 狀態保留 | C·F |
| 原分頁從網址列離開宿主,再上一頁返回;瀏覽器還原了舊畫面 | agent 重新初始化為關閉的新對話 | F |
| 網址只差一個 hash、頁籤或 Modal 狀態 | 宿主完成指定的變化;agent 工作狀態保留(從 agent 點的:並排維持、蓋板收成) | B·C·E |
| 點向目前已經完整呈現的內容、狀態與位置 | 不重做導航 | C |
| 查回來的網址,點擊時你已失去權限 | 宿主拒絕存取(拒絕頁就是目的內容);agent 不因此重設 —— 並排維持開啟,蓋板一樣收成入口鈕 | B·D·E |
| agent 猜出 `/projects/8821`,系統沒確認過 | 顯示成純文字,點不了 | D |
| 分享網址,在原宿主分頁內點開 | 執行內部導航,保留 agent 工作狀態(從 agent 點的:並排維持、蓋板收成) | B·C·E·G |
| 同一個分享網址,在新分頁開啟 | 新分頁初始化為關閉的新對話,不帶入分享者的 agent 狀態 | F·G |
| 有未送出草稿時重新整理 | 初始化為關閉的新對話,不自動還原這次的工作狀態 | F·G |
| 分頁甲關閉 agent,分頁乙正在對話 | 乙完全不受影響 | F |
| **從某一頁(例:衝刺看板)點開有 URL 的 Modal** | **Modal 疊在來源頁上**:來源頁保留作背景;agent 依寬度 —— 並排維持開啟、蓋板收成入口鈕(條 B) | B·C·G |
| **直接以 Modal 的網址進入**(重新整理、上一頁回到該網址、分享連結;沒有來源頁) | **Modal 疊在預先定義的預設背景頁上**;agent 依 F 條重新初始化(重新整理)或保留(上一頁) | C·G(·F) |

**還需要拍板的取捨:無**(表內唯一標為 AI 推導、未拍板的是「蓋板下瀏覽器上一頁 / 下一頁不收成 agent」,見來源總帳;要改就改那一列)。

最後兩列的來源(user 2026-09-09 原話):「在示意範例點擊“衝刺看板 — Sprint 24”,再點擊“任務 #4821”,modal 底下的內容應該維持在原本的狀態(衝刺看板)…要 Background location pattern:若有來源頁面,則保留該頁面作為 Modal 的背景;若無來源頁面,則將 Modal 顯示於預先定義的預設背景頁面之上」。靠 C(內部連結更新宿主,達成 URL 指定的內容、狀態與位置)與 G(宿主 URL 只定位宿主內容):Modal 的 URL 定位的是 Modal,背景是導航時攜帶的來源狀態,不在 URL 裡;沒有來源就落到預設背景。示範:`AgentPanel/展示/UrlRegistryDemo`;閘 `scripts/gates/browser/agent-url-registry-demo-invariant.mjs` S6。

### 曾經的待決題(全部已答,禁止重新列為未決)

| 曾經的待決題 | 狀態 |
|---|---|
| 內部連結本頁還是新分頁、agent 要不要讓開 | 已答 —— 你的原文第 2 句(寬螢幕不讓開);窄螢幕收成入口鈕 = 2026-09-09 你的原話(見「來源總帳」) |
| 判準是 URL 還是 fab | 已答 —— 你的原文第 4 句 |
| **沒 URL 的確認框能不能蓋住 agent** | **已答 —— 你的原文第 4 句** |
| 離開宿主再返回要不要延續 | 已答 —— 重新進入 |
| 窄螢幕要不要兩邊都能用 | 已答 —— 不要,窄螢幕抽屜覆蓋宿主(2026-09-16 起左留 48px 內距、底下鋪遮罩;遮罩點擊行為 2026-09-17 改為關閉面板;見「來源總帳(2026-09-16)」與「(2026-09-17)」) |
| 同一 URL 動態准許 / 不准許 | 已答 —— 本輪不納入,有真實需求再疊代 |

## 來源總帳(2026-09-09):窄螢幕「agent 點內部連結」

| 條目 | 來源 | 狀態 |
|---|---|---|
| 推導表原第 4 列「窄螢幕,agent 點有 URL 的 Modal → agent 抽屜保持開啟,Modal 在被蓋住的宿主區」與原第 8 列「按確認前往 → agent 抽屜仍開著,目的內容在它後方」 | **AI 從條 B「窄螢幕以抽屜蓋滿宿主」推出來的,不是 user 決定** | **2026-09-09 撤回**。錯在把「蓋滿」當成「導航後仍蓋著」;你的原文第 2–3 句要的是內容「能與 agent 同時運作」,蓋板下同時運作不可能成立,唯一能成立的是讓位 |
| user 2026-09-09 原話 | 「開啟 agent 點內部連結當然要有優先呈現該連結內容啊,怎麼可能讓 agent 還霸道佔位?原則到底是哪裡寫錯了?」 | 現行 SSOT。落到條 B 末句、推導表「窄螢幕(蓋板),agent 點內部另一頁」「窄螢幕,agent 點有 URL 的 Modal」「按確認前往」三列 |
| 條 E 加「以及條 B 窄螢幕的收成」 | **AI 推導**(結論兩兩相容性掃描:原 E「開關只由你明確的開關操作改變」與新條 B 互斥,不改 E 兩條不能同時為真);user 未逐字說過 | 依你的原話採納,未拍板 |
| 「收成 = 入口鈕、不是卸載」 | `agent-panel.spec.md`「關閉不等於卸載」(2026-09-07 G2)既有 | 沿用 |
| 瀏覽器 chrome 的上一頁 / 下一頁在蓋板下**不**收成 agent | **AI 推導**(它不是「agent 內的動作」;推導表「同分頁在宿主內按上一頁 / 下一頁」列維持原答案)。**2026-09-29 依據補齊(待辦總帳 OD3)**:HTML Standard 把 Android 返回鍵與 Esc 歸為同一類 close request(<https://html.spec.whatwg.org/multipage/interaction.html#close-requests>「Some example close requests are: The Esc key on desktop platforms. The back button or gesture on certain mobile platforms such as Android.」),而本 DS 已裁「面板是常駐 app UI,Esc 永遠不關」(`agent-panel.spec.md`「Esc 永遠不關面板」段,引 Microsoft「The Esc key only affects transient UI, it does not close, or back navigate through, app UI.」)—— 返回不關是同一條不變量的機械結果;桌機的上一頁不在 close request 例子裡,只做歷史導航。Radix Dialog / Popover 與 Headless UI Dialog 都不綁 history(<https://github.com/radix-ui/primitives/issues/2586>、<https://github.com/tailwindlabs/headlessui/issues/1985>);WICG 明言用 history 管 UI 狀態「generally not great」(<https://github.com/WICG/close-watcher/blob/main/README.md#L328>)。唯一反向慣例是 Android 原生(MDC standard sheet 也接返回鍵收起),要走那條得註冊 CloseWatcher,而 HTML spec 讓 Esc 與返回走同一路 → 等於推翻「Esc 不關面板」;那才是牽動既有裁示的取捨,現行不動 | AI 推導、與平台模型一致;示範照此 |

## 來源總帳(2026-09-16):窄螢幕蓋板「留邊 + 遮罩」

條 B 的「蓋滿」自本日起改為「覆蓋宿主(左留視窗內距、底下鋪遮罩;遮罩只提示、點了不關)」;推導表「寬 → 窄 → 寬」列與已答題「窄螢幕要不要兩邊都能用」同步改字。

| 條目 | 來源 | 狀態 |
|---|---|---|
| 左留一道邊、邊距 = 滿版 modal 離視窗的最小邊距、底下鋪滿版遮罩、遮罩點了不關 | user 2026-09-16 原話:「Agent panel 在視窗小於 break point 之後會變成滿版的設計，我在想此時是否可以讓 agent panel 最左邊與視窗左邊維持一定的邊距（該邊距應該同滿版modal距離視窗的最小邊距，應該是48px?)，且此時該agent panel底下會有滿版的遮罩，若點擊到該遮罩不會有任何反應故點擊遮罩不會關閉agent panel,其單純只是用來讓使用者知道agent panel底下還有東西」;同則:「我把我的提案調整如上，你先忘掉我之前的提案以及你之前的對於提案的解法」 | 現行 SSOT。落到條 B、推導表、`agent-panel.spec.md`「與 app 的推擠與斷點」 |
| 開工 | user 2026-09-16 原話:「照你建議開工」(建議 = 同日 AI 提案:一行樣式 + 重用並存遮罩、不新增 prop、不動 Esc / 關閉路徑 / 入口鈕 / 並排態) | 依原話採納 |
| 邊距吃 Dialog 的 `--layout-space-viewport-inset`(48px),不新造 token | user 原話已指「同滿版 modal 距離視窗的最小邊距,應該是 48px?」;**AI 確認**該值的既有主人是 `dialog.spec.md`「Viewport Inset」與 `layoutSpace.spec.md` | 依原話落地 |
| 遮罩重用 `lib/overlay-coexistence.ts` 的 `CoexistenceMask`(z-30、`--overlay`、替 `persistentElements` 挖洞),**接住指標但無任何行為**(第一版寫成 `pointer-events:none`,同日第二次回報後撤回) | **AI 建議**(理由:不手刻第二份遮罩;z-30 才不會壓過並存 modal z-40;無行為 = user 要的「不會有任何反應」),user 以「照你建議開工」採納 | AI 建議、user 採納 |
| 點留白處**不得**穿到底下的 modal | user 2026-09-16 第二次原話:「agent panel 變為近乎滿版時 若其底下有開啟的 modal, 為何點擊露出的遮罩會關閉agent panel底下的modal?? 照理說點擊該遮罩不應該發生任何事情吧?? root cause 是甚麼??」;根因 = 第一版遮罩 `pointer-events:none`,點擊穿到被抑制的宿主,並存 modal 的框外點擊偵測把它當框外 → 關;修法 = 遮罩加進面板保留集合、拿掉 pointer-events:none、共用遮罩算洞時「遮罩不是洞」、框外守衛把常駐殼子樹視為不關(閘:url-registry S9「留白處點一下 → 面板仍開、modal 仍開」) | 現行 SSOT |
| 蓋板底色 `--surface-raised` + 陰影 `--elevation-200`(與 Sheet 同一組) | **AI 依既有 token 語意對齊**(semantic.css:遮蓋型浮層必不透明;`--elevation-300` 不存在,舊寫法等於無陰影;2026-09-16 最終驗證抓到) | 機械對齊,非新決策 |
| 遮罩量的是**容器**不是視窗(容器 = 視窗時相同) | **AI 推導**(面板本來就以 absolute 住在容器裡,`agent-panel.spec.md`「量的是容器不是視窗」既有) | 沿用既有 |
| 世界級 modal 抽屜的**預設**多為「點遮罩即關」(Material side sheet / Ant Drawer `maskClosable` 預設 true);本案刻意不關 | user 決定(上列原話「若點擊到該遮罩不會有任何反應」);各家皆提供「不關」的正式選項(MDC dialog `scrimClickAction` 設空、Ant `maskClosable=false`、Radix `onPointerDownOutside` preventDefault) | 刻意偏離預設,已記錄 |
| Esc 不關面板、關閉仍只有 × 與入口鈕兩條路、入口鈕行為不變、斷點 960 與並排態不變 | **AI 建議**「其餘不動」,user 以「照你建議開工」採納 | AI 建議、user 採納 |

## 來源總帳(2026-09-17):遮罩點擊改為「關閉面板」

條 B 的「遮罩只提示、點了不關」自本日起改為「**點遮罩關閉面板**」。09-16 那一版**不刪**(M36:兩條都是 user 的話,留著才看得出演變)。

| 條目 | 來源 | 狀態 |
|---|---|---|
| 點遮罩關閉面板 | user 2026-09-17 原話:「然後 agent panel在小於某break point 變為近乎滿版時，點擊其底下出現的遮罩原本是定義為不會有反應的，現在如果改為定義成點擊該遮罩會關閉agent panel的話，需要怎麼調整?會大動嗎？」——**這句是問句**(M36:問句 ≠ 同意),真正的採納是同日下一則對並存 modal 方案的「照你建議」,以及 2026-09-18「agent 面板遮罩改成點擊關閉 你這個到底改好了沒?」把它當已定案 | 現行 SSOT。落到條 B、`agent-panel.spec.md`「與 app 的推擠與斷點」與「Esc 與關閉語意」 |
| 並存 modal 時**只關面板、modal 留著**(a 案) | user 2026-09-17 原話:對 AI 列的 a / b 兩案回「照你建議」(AI 建議 = a:只關代理面板,modal 留著;理由 = 現有守衛天然就是這個行為,不用動並存邏輯) | AI 提案、user 採納 |
| 這一版**回到** user 自己 2026-09-16 的第一版提案 | user 2026-09-16 04:00 原話即為:「若點擊到該遮罩會關閉agent panel,應該很類似sheet元件?」;同日 05:23 改成「不會有任何反應」;09-17 又改回「會關閉」 | 事實記錄,非新決策 |
| 與世界級預設一致(不再是刻意偏離) | Material MDC `scrimClickAction` 預設 close、Ant Drawer `maskClosable` 預設 true、Radix Dialog 外點即關 | 09-16 那列「刻意偏離預設」自本日起失效 |
| `onClose` **必填**,不得以「有沒有傳」決定行為 | **AI 修正(2026-09-18)**:第一版寫成可選、理由「向後相容」,結果 URL 註冊表示意那則沒傳 → user 在預覽站點遮罩「根本沒有任何反應」。依 `agent-panel.spec.md` §2 與 M23(f)「無內建行為的 callback 一律必填」改為必填;機械閘 `scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs` | AI 修正,非 user 決策 |
| url-registry S9 由「留白處點一下 → 面板仍開、modal 仍開」改為「→ 只關面板、modal 留著」 | 同上 a 案的機械落地 | 閘已同步 |

## 動工前要處理的三個落地差距

> **這三個都不是產品選擇,是現況擋著原則落不了地。**

| # | 差距 | 現況 | 狀態(2026-09-08)|
|---|---|---|---|
| 1 | **Dialog 的背景隔離會把 agent 一起關掉** | Radix 的 modal 分支寫死 `hideOthers(content)`(只保留 content、無白名單)+ 焦點鎖 + body 不可點;`modal={false}` 則三件全關**連 Overlay 都不渲染**。兩個預設都不是條 A/B 要的「其餘 inert、但這幾塊仍可用」 | **DS 層已解,產品層未完**(見下)|

**差距 1 的現況(2026-09-08)**

| 部分 | 狀態 |
|---|---|
| DS 並存 primitive | **已解**:`lib/overlay-coexistence.ts` 用 `aria-hidden` 官方的 `suppressOthers([保留節點])`(支援時走原生 `inert`);`Dialog` 加中性 opt-in `persistentElements`(世界級前例:Chakra `persistentElements`),**不傳就完全是原本的 modal**。閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` **兩條路都驗**:並存路徑常駐區可聚焦、背景 `inert=true`;預設路徑框外仍可用 0 個 **2026-09-08 補**:並存時 Radix 不畫 Overlay,DS 自畫 `CoexistenceMask`(常駐節點挖洞的遮罩,z-30);Dialog / FileViewer 加 `portalContainer` 供畫布傳送 |
| 窄版層級 | **已解**(2026-09-08,R3 後定為三層):並存中的 modal `z-40` < agent 蓋板 `z-[45]` < 一般 modal `z-50`。實測面板祖先是 `position:relative; z-index:auto`(**不建立堆疊脈絡**),所以它直接跟 body portal 的 Dialog 比大小 —— 原本 `z-20` 會被 modal 蓋住;第一版改 `z-[60]` 又會把**不並存**的一般 modal 也蓋掉(Codex R3 抓到),所以拆成三層。大小關係由 `agent-panel-breakpoint.mjs` **讀原始碼機械比對**,不靠註解 |
| 窄版「宿主不可操作」涵蓋 portal | **已解**(2026-09-08):原本是「對兄弟節點設 inert」,只涵蓋宿主 DOM 內的節點,**body portal 出去的浮層完全不在裡面** —— 窄版時那個 modal 會既蓋在上面又可以操作。改用共用 primitive `suppressOthers([面板])`(保留這一塊、其餘全部抑制),portal 出去的也照樣被抑制 |
| URL 註冊表 | **未解**:誰算「有 URL 的目的地」還沒有註冊機制;`persistentElements` 只是能力,呼叫端要有依據才知道何時傳 **DS 側已示範**(2026-09-08):story `AgentPanel/展示/UrlRegistryDemo` 用**明標假資料**的目的地清單 + 模擬網址列演出「有 URL 的 modal 可並存 / 沒 URL 的確認框擋 agent / 未確認的目的地不是連結 / 草稿跨導覽與關閉重開不丟」,閘 `scripts/gates/browser/agent-url-registry-demo-invariant.mjs` 逐條走過;真正的註冊表(誰有 URL、由誰確認)是產品側的工作,不進 DS |
| FileViewer | **已解**(2026-09-08):加上與 Dialog **同一份契約、同一支 primitive** 的 `persistentElements`(它直接建 Radix Root/Portal、不經 DS Dialog,只改 Dialog 會漏掉它);快捷鍵作用域從「排除輸入框」改成「事件來源必須在檢視器內」。舊判準在「檢視器是唯一可聚焦的東西」的年代看不出問題 —— 那是**被 modal 遮住而剛好沒事**,不是真的有作用域。閘 `scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` 兩條都驗(外面不得生效 / 裡面仍然要生效)|
| Esc 分派 | **已解**(2026-09-08):面板在 **`window` 的 capture 階段**攔 Esc(捕獲順序 window → document,結構上一定先於 Radix 的 document capture,不靠註冊順序的僥倖),焦點在面板內時 `preventDefault()`;Radix 的 `if (!event.defaultPrevented && onDismiss)` 因此不 dismiss。對照組驗焦點在 modal 內時仍然關得掉 |
| 並存時的 outside dismiss | **已解**(2026-09-08):非模態分支會在「焦點跑到框外」時 dismiss —— 把焦點移進常駐區域就等於框外互動,對話框當場關掉(實測連 Esc 都還沒按)。Dialog 在有 `persistentElements` 時擋掉來自常駐區域的 `onFocusOutside` / `onPointerDownOutside` / `onInteractOutside` |

| 2 | 面板關閉時整個卸載 | `agent-panel-fab.tsx:813` 起 Dock 預設開啟、關閉時卸載面板 —— 沒辦法保證 F 條「初始化為關閉」與 E 條「閱讀位置保存」 | **已解,但範圍是**:2026-09-07 `display:contents` keep-mounted 解的是 E 條「閱讀位置保存」與 F 條的「初次進入 / 重新整理 / 新開分頁初始化為關閉」(`defaultOpen=false`);F 條最後半句「**原分頁離開宿主後返回**」(back/forward cache 還原、元件不重掛)2026-09-29 才補:`AgentPanelDock` 聽 `pageshow` persisted 關回、宿主重設對話(`agent-panel-fab.tsx:911-926`、`agent-panel.stories.tsx:1136-1145`)。閘 `agent-panel-reopen-state.mjs` + `agent-url-registry-demo-invariant.mjs` S14 |
| 3 | 推擠與斷點還掛在 backlog | `agent-panel.spec.md:83` 明寫「面板與 app 的推擠/斷點 = backlog」—— B 條要落地,這一條得先解 | **已解**(2026-09-07:容器基準斷點 1080,2026-09-09 user 拍板改 960「我覺得 960px 作為 agent 蓋板的斷點應該可以」+ `resolvePanelWidthMax`;閘 `agent-panel-breakpoint.mjs`)|

## 來源與審查紀錄

五輪跨模型對辯,後兩輪 codex(gpt-6-astra,ultra 思考力度)在用完即丟的 git worktree 裡直接讀 repo,
引用的都是實際 file:line。該輪它校正了兩處措辭:`agent-panel-fab.tsx:863` 只能推翻
「當下看得見 fab = 有資格」,不足以推翻「宿主配置了 fab」那種寫法;以及「捲動位置」應寫成
「閱讀位置」,否則會連正常的串流跟隨與換行重排都一併禁止。
