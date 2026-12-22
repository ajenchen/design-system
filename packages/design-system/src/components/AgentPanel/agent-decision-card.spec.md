# AgentDecisionCard 設計原則(AgentPanel 家族;獨立 SSOT)

> **本 spec 是 AgentPanel 家族決策卡的獨立 SSOT**(2026-09-27 從 `agent-panel.spec.md`「元件規格」第 8 節整段抽出,避免單一 spec 過長(674 行 > 500 硬上限,待辦總帳 N19);內容零改動,只加本檔頭與檔尾指標)。家族定位 / Token / 何時用 / 動畫總表 / Esc 與關閉語意 / 禁止事項仍住 `./agent-panel.spec.md`;程式碼在 `agent-panel.tsx`(`AgentDecisionCard` 與產題守則機械層 `warnDecisionRules`)。
>
> **Layout Family**:同 `agent-panel.spec.md`(self-contained 容器家族;決策卡繼承 Popover surface 配方 + SurfaceFooter,見下)。本檔不另立 family。

### 8. AgentDecisionCard(決策卡)

- 僅代理被阻擋、需人決策時出現;完全覆蓋輸入區、貼面板底。
- 繼承 Popover surface(rounded-lg、border、elevation-200、compact header:題目行高 21 + 上下 `--layout-space-tight`,沒有小標時標準密度 45 / 寬鬆密度 53(2026-11-13 量到後寫準;之前只寫 45)—— 決策卡不在 Popover 裡,間距跟頁面密度走【AI 推導 2026-11-13:這個原因是讀程式得到的 —— 把間距鎖在標準密度的是 Popover 的外殼(`../Popover/popover.tsx`),決策卡只借外觀、沒有用那個外殼】)+SurfaceFooter;
  改寫:無下圓角;header 下、footer 上無分隔線;body 上下無內距、左右 `--layout-space-loose`。【AI 推導 2026-11-13,下面兩句粗體的間距都是;畫面沒有改,只把原本沒寫的這兩段寫下來;間距規則的 SSOT = `../../tokens/layoutSpace/layoutSpace.spec.md`】**題目 → 第一張選項卡 = `--layout-space-tight`**(標準密度 12 / 寬鬆密度 16):照該檔規則 2(標頭 → element = tight;選項組是一組輸入控件 = element)。不套該檔「元件角色」那段 user 2026-11-14 在 A5 成品頁的留言 ① 的原則(標頭底下第一個東西有完整外框 → `loose`)【AI 推導 2026-11-14】:選項卡雖然有框,整組是一組輸入控件(RadioGroup / CheckboxGroup)—— 就是前一句的「選項組 = element」,也是「元件角色」那段寫明「表上明列 element 的欄位 / 按鈕 / Alert 有框也照 element」的那一類;user 2026-11-11 規則 3「標題區 → 內容」那一條(完完全全在描述下方的東西 → 親近)管的是內容區裡的小標題、不是 chrome 標頭,這裡只當旁證;理由全文住該檔規則 2「適用範圍與量法三點」(2) 段末。標題列沒有分隔線,標題列的下內距與 body 之間沒有東西隔開,眼睛只看到一段距離 → 這一段只由標題列的下內距給、body 頂部不再給(同檔規則 2「適用範圍與量法三點」(2):從「標頭內容的底」量到第一張卡頂;量法全文住那裡,逐項判法住 `scripts/gates/browser/header-first-gap-invariant.mjs` 的頁面量具(決策卡那支閘用的是同一份)。例:沒有小標的 AgentDecisionCard,× 鈕的外框是透明的、比題目那一行低 3.5 / 5.5px(標準 / 寬鬆密度),看不到、不算 —— 最低的內容是題目那一行,量到 12 / 16;把 × 的外框算進去會量成 8.5 / 10.5(這幾個數字是量到的現況))。**最後一張選項卡(有錯誤時是錯誤訊息 —— 這一項是讀程式推的,閘沒有開到錯誤狀態)→ 按鈕 = footer 自己的上內距 `--layout-space-tight`**:body 底部與頂部同值 = 0(同檔規則 4 表第 4 列:容器不擋頁面、高度貼著內容 —— 決策卡只蓋住面板的輸入區、不是 modal;本卡說的「阻擋」照本節第一條讀,是代理被擋住、等人決策,擋的不是整頁)。「header 下、footer 上無分隔線;body 上下無內距」是 2026-09-02 隨規格入庫的寫法,有沒有 user 逐字說過查無。這一段由 `scripts/gates/browser/agent-decision-card-validation-invariant.mjs` 的 G 系列機械檢查(有 / 沒有小標 × 標準 / 寬鬆密度量像素)。
- Header:`[小標「n / N」(僅 N>1)][題目 text-body font-medium][×=取消]`;× 的名字(aria-label;icon-only Button 自動帶出同字 tooltip)=「取消」(`labels.cancel`,見「關閉」條);小標字樣、距題目與 × 的位置照 `../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」標題區(`SurfaceEyebrow`)。
  **選填題題目後加「(選填)」,必答題不變**(依據:user 2026-11-10 在決策頁選「標示:甲」,甲的原文:「選填題題目後加「(選填)」,必答題不變。」):
  字由元件加(`labels.optionalSuffix`,DS 預設「(選填)」,consumer 可換英文),接在題目文字後、同一行同字級同色 —— 照 DS 既有寫法
  (`../Accordion/accordion.stories.tsx` 的 FieldLabel「專案識別碼(選填)」、`../PeoplePicker/people-picker.stories.tsx`「代理人(選填)」;
  同本卡選項後的「(建議)」接法)。只標少數那一邊:決策卡預設必答、選填是少數 —— GOV.UK「add ‘(optional)’ to the legend」「Never mark mandatory fields with asterisks.」
  (<https://design-system.service.gov.uk/patterns/question-pages/>)、Carbon「If the majority of the fields are required, mark only the optional field labels with (optional).」
  (<https://carbondesignsystem.com/patterns/forms-pattern/>)。
- 選項卡(2026-09-02 user 定的樣張;user 原話(逐字)「決策卡的樣式根本跟我定義的不一樣啊」(2026-09-02,對話紀錄 b1e3fe19 第 55233 行)、「你他媽灰底內的radio 包刮title包刮description」「所有定義都應該不偏移就是完全按照ds的ssot」(原文兩行)(2026-09-01,第 48602 行);原話講到的是灰底卡、卡內照 DS,下面的數值照樣張抄,樣張原檔查不到):每個選項=灰底卡 `bg-secondary rounded-md px-3 py-2`,
  **整卡可點**:卡內任一點點一下 = 點控件一次(`ds-canonical/references/hit-area-canonical.md` 一-4「點下去等於點控件」;控件與 SelectionItem 的 `<label for>` 照它們自己的轉發、「其他」輸入格的外框歸輸入格,其餘由卡轉給控件 —— 同一下點擊只有一個主人,`agent-panel.tsx` `pressOptionCard`;機械閘 `scripts/gates/browser/agent-decision-card-option-press-invariant.mjs` 逐點量切換次數;滑過見下一條);卡片組合 `SelectionItem`(**py 0**:卡的 py 8 是唯一行距 owner,SelectionItem 自帶
  (32−1lh)/2 歸零,避免 double padding——`../Checkbox/checkbox.spec.md`「零外部 gap」鐵律的反向)
  + RadioGroupItem md(複選=Checkbox md);radio↔label 8、label↔description 2;卡間距 8(不跟密度變)。
  卡間距維持 8、不改成跟「題目 → 第一張」「最後一張 → 送出」一樣的 12 / 16:2026-11-17 r12 決策頁第 2 題「決策卡的選項卡之間要不要拉開」(甲 維持 8 / 乙 改成三段一樣),
  user 回「都照你建議，你的理由合理」= 甲(對話紀錄 96d711a5-00d3-43ef-b37c-7309237e0e6c.jsonl:34266;決策頁 = PR #172 第十二批 r12)。
  頁上建議甲的理由(AI 寫的)引 user 2026-10-21 09:13 原話(節錄,／ = 原文換行;那一題 S3 原本問的是設定列)「selection item通常應該是用在／一個群組內要進行選擇／所以彼此之間會是緊密相鄰」:
  選項是同一題裡的幾個選擇,彼此該比較近;篩選的群組是各自獨立的幾組條件,關係不同 —— 所以卡間距不跟上下一樣(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題區 → 內容」第 3 題的卡片分法:同一題的選項卡 → 見 r12 第 2 題 = 本段)。2026-12-06 起同檔總原則 ③ 第 3 條改寫:選項卡仍是一串,縫照元件規格 = 本段的 8;題目 → 第一張、最後一張 → 送出照本檔上方(決策卡不歸 ③ 管,③ 第 6 條)。
  「其他」卡永遠最後、**常駐 Input**(md 32;label 行框↔Input 8;左縮排 24 = radio 16 + gap 8 對齊 label,
  [Polaris ChoiceChildren 同款](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Choice/Choice.module.css);
  距卡右/下各 12);指標按進輸入格或開始打字即選中「其他」,只用 Tab 經過不改選取(只用鍵盤的人才走得過這一格:選填題清掉後只用 Tab 走到「下一題」,[WCAG 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html));**滑鼠/觸控點整張「其他」卡 → 自動聚焦 Input**(明確指向意圖),
  鍵盤選中不搶焦點 —— 方向鍵(APG radio roving)、焦點在圓 / 方框上按 Space(APG radio「Space: checks the focused radio button」,
  <https://www.w3.org/WAI/ARIA/apg/patterns/radio/>)都只改選取狀態、焦點留在原處,Tab 一步即到 Input;radio `aria-controls` 指向 Input。
  幾何:一般卡 8+21+2+21+8 = 60;「其他」卡 8+21+8+32+12 = 81。
- 選項卡滑過(2026-09-26 AI 建議,列在「其餘建議」、user 未另提 → AI 判讀照建議做;user 的問句見上;待辦總帳 B12):指標在整張卡的**任何位置**(內距、圓與字的空隙、說明文字、「其他」卡的輸入格),
  卡內的圓(複選是方框)照它被自己的 label 滑過時的樣子變色 —— 顏色即 `../Checkbox/checkbox.spec.md`「狀態」Radio / Checkbox 表的 hover 列,
  不新增顏色;**卡片灰底不換色**、字色不變;卡與卡之間的 8 不屬任何卡,滑過不變、點了也不選。
  理由:DS 原本的單選/複選項目本身沒有滑過樣式,回應的只有控件(`../SelectionControl/selection-item.spec.md`「為何無 ColorMatrix / StateBehavior」),
  指到字上圓也會變是 HTML label 的轉發;選項卡的命中區是整卡,同一套語言的回應範圍就是整卡。
  user 原問句(逐字;問句,不是決定):「我覺得好像不用加上底色變化，若它是 radio 的話，那滑到整個 radio item 應該跟原本的radio item有一樣的設計語言？仔細研究查查原本hover radio item會長怎樣？全盤確認。」
  「其他」卡指在輸入格上:圓照樣變,輸入格外框自己的滑過疊在上面 —— 卡片是宿主、輸入格是卡內控件,宿主保留自己的滑過
  (`../../tokens/color/color.spec.md`「Hover 換色配對總則」巢狀滑過段;套到「宿主的滑過是控件變色」是 AI 推導);點輸入格即選中「其他」,圓亮起來的承諾成立。
  作法:卡片掛具名群組 `group/agent-option`,控件把**自己的** `hover:` 配對原樣接到群組滑過(`agent-panel.tsx` `OPTION_RADIO_HOVER` /
  `OPTION_CHECKBOX_HOVER`,逐條鏡射 `../RadioGroup/radio-group.tsx` / `../Checkbox/checkbox.tsx` 的 hover 行,owner 改色時同步改);
  不把整卡改成 `<label>`:卡內已有 SelectionItem 的 label、`<div>` 與輸入格,違反 [WHATWG label 內容模型](https://html.spec.whatwg.org/multipage/forms.html#the-label-element)。
  鍵盤不受影響(焦點框仍在控件本體)。世界級:卡片式單選 [Joy UI Radio `overlay`](https://github.com/mui/material-ui/blob/f2e0dab9d80271310843c57b9bd430e07e267b8d/docs/data/joy/components/radio-button/radio-button.md#L113-L119)
  同形(整卡可點、滑過只變圓;Joy UI 已於 2026-03-11 自 MUI 主 repo 移除,只作曾經的做法);Carbon RadioTile 改換卡片底色
  ([_tile.scss#L62-L73](https://github.com/carbon-design-system/carbon/blob/7e8c8f7db6dd2ed98c4947b78b37614f43eda920/packages/styles/scss/components/tile/_tile.scss#L62-L73)),
  本 DS 不採 —— 單選狀態表的底色欄一律不變(`../Checkbox/checkbox.spec.md`「狀態 › Radio」)。
- 關閉:header × 恆渲染,= **取消**(`onCancel()`,**不帶任何答案** —— 預選的建議也不算使用者選的;預選只有按「下一題 / 送出」才成為答案),
  卡片收起,代理停下、等使用者下一則訊息(接 AI 的產品端怎麼做見本檔末「接 AI 的產品端」);名字 / 提示「取消」(`labels.cancel`)。footer 沒有跳過 / 取消鈕。
  **Esc = 同一個動作**:焦點在卡片裡按 Esc → 取消。卡片是代理被擋住時才出現、答完就收的暫時層,照 `../../../ds-canonical/references/keyboard-model-canonical.md`
  「`Esc` 一次只關最內層」算一層:焦點不在卡片裡不算(Esc 照面板原本的規則);卡片裡開著更內層(滑過 × 浮出的提示)先關那一層;輸入法組字中只取消選字。
  在面板裡一次只少一層:取消卡片之後,並排時再按 Esc 什麼都不關,浮層時再按才關面板(`./agent-panel.spec.md`「Esc 與關閉語意」)。
  機制:卡片根宣告 `data-escape-layer`,面板的分區判定 / 外層浮層守門把這一下留給卡片(`../../lib/overlay-escape.ts`;`agent-panel.tsx` `onCardKeyDown`)。
  無外點關閉【AI 推導 2026-11-15】:卡片不是浮層,只蓋住輸入區;使用者回頭捲對話、點訊息工具列是在讀,不是要取消
  (keyboard-model-canonical「點外面:留在點的地方」講的是浮層的焦點,這裡沒有浮層要關)。
  `onCancel` / `onSubmit` 為必填 prop(× 與送出鈕恆渲染、卡片沒有內建行為,沒傳 = 按了沒反應、使用者離不開這張卡;agent-panel.spec.md 固定 anatomy 律,
  `scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs` 守型別層,同一支也守 `onCancel` 不帶參數)。
  命名(`ds-canonical/references/naming-conventions.md` 三題):(1) DS 既有 `onCancel` = 放棄、不提交(`../Field/field-edit-keys.ts` 就地編輯的 Esc、
  `../DataTable/cell-registry.tsx` 格編輯器),同義;(2) [Ant Design Modal `onCancel`](https://github.com/ant-design/ant-design/blob/master/components/modal/index.en-US.md)
  「Specify a function that will be called when a user clicks mask, close button on top right or Cancel button」(同表 `keyboard`「Whether support press esc to close」)、
  [React Spectrum AlertDialog `onCancel`](https://react-spectrum.adobe.com/react-spectrum/AlertDialog.html)(`() => void`,「Handler that is called when the cancel button is pressed.」);
  (3) 不用 `onDismiss`(`../../../ds-canonical/references/props-naming.md`:通知被忽略、不影響流程 —— 這裡會讓代理停下,影響流程)、不用 `onClose`(同表:關閉浮層 session;卡片不是浮層)。
  2026-11-15 前叫 `onSkip(answers)`;語意變了(舊的是「拿建議繼續」),**不留舊名當別名**,傳 `onSkip` / `labels.skip` 在型別層就報錯。
  依據:user 2026-11-11 兩句(逐字;都是問句):「第三題我認為點擊跳過表示全部都沒選吧？ 全部都沒選的話其他 ai agent 會怎麼處理我們就一樣的方式？按照世界級的設計？」
  「我覺得不要取決於我們的文字來定義我們的功能吧？ 我覺得我們的x其實才是取消和esc之類的吧？跟claude code比較像吧」—— 是 user 提的方向,AI 同意並照做,不是 user 拍板;
  名字用「取消」二字、Esc 的層次、回執那一行、給 AI 的訊號、參數改名是 AI 依這兩句落地的細節【AI 推導 2026-11-15】。
  取代的是 user 同日回覆「跳過:甲」的後半。甲的原文(AI 建議、user 選甲):「拿掉下方的「跳過」，只留右上角 ×；× 的提示文字改成「跳過全部，用建議繼續」。第一題下方只剩「下一題」，第二題起是「上一題 / 下一題」。」
  —— 前半(拿掉下方的跳過、只留右上角 ×、footer 組成)不變;後半「× = 用建議繼續」的前提「Skip=全部用預設繼續(非取消)」是 2026-09-02 隨規格入庫的寫法,查無 user 原話。
  user 最早的提問(逐字;原始對話 2026-11-10T14:48:18Z 核過,開頭「再者，」是原文 —— 待辦總帳那一行少了這兩字):「再者，ai agent決策卡的部分，下方有「跳過」，其應該跟點擊x是一樣的意思？那是否文案要改成「取消」之類的？或是建議拿掉這個按鈕？」;
  另在選填題那張圖留言(逐字,問句):「跳過要拿掉？」(AI 回答「要」)。
  對照:[MCP 徵詢規格](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2025-06-18/client/elicitation.mdx)把回應分三種,
  `cancel` =「User dismissed without making an explicit choice」(例:「User closed the dialog, clicked outside, pressed Escape, etc.」)、`content` 通常省略 ——
  關掉不等於回答;它把「點外面」也列進去,本卡不採(見上方「無外點關閉」)。Claude Code 官方文件:問題卡「Questions stay open until you answer them」
  (<https://code.claude.com/docs/en/tools-reference.md>)、vim 編輯模式下在「其他」那一列打字時「press `Esc` twice to cancel the question」(<https://code.claude.com/docs/en/interactive-mode.md>「Cancel a question in vim mode」標題底下 —— 這句只講 vim 模式;本 DS 一下就取消)。
  問題卡被取消之後代理是否停下,Claude Code 文件沒有單獨一句,不引為依據(它寫明的是權限詢問:「If you select **No** without a comment on a prompt from the main conversation,
  Claude Code stops the turn.」,<https://code.claude.com/docs/en/permissions.md>,只當旁證);本卡「代理停下」的依據是上面 user 的方向與本節第一條「僅代理被阻擋、需人決策時出現」。
- 收起後的焦點:送出 / 取消(× / Esc)之後 consumer 卸載卡片,握著焦點的那顆鈕跟著不見 —— 焦點在卡片裡時交給**面板的對話輸入框**(`AgentPromptInput` 的輸入格),不掉到 body
  (`../../../ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 body」;W3C APG dialog:按的元素不在了 →
  「focus is set on another element that provides logical work flow」,<https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>)。落點【AI 推導】:卡片本來就完全覆蓋輸入區(本節第一條),
  收起後露出來的就是它,使用者下一步是看代理怎麼接、或自己再打一句(取消之後代理停下,下一步一定是使用者打字)。焦點不在卡片裡不動;consumer 送出後不卸載卡片(例如換成讀取中)時焦點留在原處。
  作法:`AgentPanel` 提供、`AgentPromptInput` 登記輸入格(`agent-panel.tsx` `AgentComposerContext`),卡片在卸載那一刻(版面效果收尾,DOM 還在)檢查焦點、
  交接走 `../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`(同「上一題」「清除選取」)。面板外單獨用卡片、或面板裡沒有輸入框時沒有落點可交,不動。
  **輸入框比卡片晚出現**(consumer 卡片顯示時不畫輸入框、收起後才畫;2026-11-12 審查補記的缺口,2026-11-15 補上):卸載那一刻還沒有輸入格可交 → 面板記下欠一次焦點,
  輸入格一登記就接手(`handOffFocusToComposer` / `claimPendingComposerFocus`)—— 只在那時焦點仍在 body 才接;使用者在輸入框出現前自己把焦點帶去別處(任何一次聚焦)就作廢,不搶。
  閘:`scripts/gates/browser/agent-decision-card-clear-invariant.mjs` O14f(鍵盤按「送出」)、O28f(滑鼠按標題列 ×)、O29f(鍵盤 Esc)—— 斷言卡收起之後焦點 = 輸入格、不是 body;
  O30(輸入框晚出現:卡片收起時輸入框不在、之後才登記)。`--selftest` ⑱ 卸載後 blur → O14f / O28f / O29f 紅;㉒ 拿掉「欠一次」的接手 → O30 紅。
- 步進:**一題一步**,footer 右側:第一題只有「下一題」(只有一題的卡 =「送出」);第二題起「上一題」+「下一題」、末步「送出」(上一題:答案保留;
  [GOV.UK Back link](https://design-system.service.gov.uk/components/back-link/)「Make sure the link takes users to the previous page they were on, in the state they last saw it.」同款,
  2026-09-02 落地(原另列 Material 第 1 版(2014)Steppers 頁,2026-11-21 複查該頁沒有任何上一步 / Back 鈕的說法,談回頭的只有「Editable steps allow users to return later to edit a step.」,撐不起這句,拿掉;Material 3 的元件頁是單頁應用、讀不到內文,未比對);原記為 user 拍板,依據是 user 在 artifact 的留言討論,原話未留存 —— 來源不明);主鈕靠右、每一題同一個位置;header × 恆為取消(見「關閉」條)。
  第二題按「上一題」回第一題:第一題沒有上一題,那顆鈕跟著卸載 —— 焦點在它身上時交給第一題的選項入口(單選 = 已選的圓、沒選 = 第一個圓;複選 = 第一個方框),不掉到 body
  (`../../../ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 body」;落點【AI 推導】:按上一題 = 要改上一題的答案,同「清除選取」後的落點;
  焦點不在它身上不動,同 `../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`;第三題回第二題時上一題還在,焦點留在原處)。
  「下一題」/「送出」恆可按,只有一題時也是(不走 `../Field/form-validation.spec.md`「Submit Button 狀態」的「只有一個」那一列),只在按下時驗這一題(「其他」要不要填看「其他」選了沒 = 跨欄位,規則 9):
  沒選(選填題 `optional` 除外 —— 題目後有「(選填)」,見 Header 條:照常前進,值為空字串)或「其他」空白 → 不前進,`FieldError` 放在最後一張選項卡之後,**距離 = 卡間距 8**
  (依據:user 2026-10-29 原話(逐字;與 10-29 對話第十一輪的逐字彙整一字不差,本機紀錄不進版控)「此外決策卡是否next/submit按鈕都不應該disable?然後點擊這些按鈕若有出錯 應該用跟 field 的 error msg 一樣的字放在最後一個選項的後面跟最後一個選項距離=選項跟選項之間的距離？你覺得如何？」—— 問句,照提案落地;
  8 這個數是 AI 依既有規則定:世界級一致的只有「錯誤不比選項之間更靠近最後一個選項」—— Polaris ChoiceList 選項間 16 時錯誤也離 16、選項貼齊時錯誤 4
  (<https://github.com/Shopify/polaris/blob/5131f8a68b366f55a6e9e3a9e2dd624d4989cd33/polaris-react/src/components/ChoiceList/ChoiceList.tsx#L132-L150>)、
  Carbon 直排選項間 6、錯誤離最後一項 12(<https://github.com/carbon-design-system/carbon/blob/487b24869143fe35599118760ef39d17d8696c65/packages/styles/scss/components/radio-button/_radio-button.scss>
  `--vertical .radio-button-wrapper` 與 `__validation-msg`);Field 內部 gap-1 4 比卡間距 8 還近,兩家都排除,剩下的 8 = user 提的「= 選項跟選項之間的距離」、不新增數值);
  錯誤文案(DS 預設,`labels.errorSingle` / `errorMulti` / `errorOther`)=「請選擇一個選項」「請至少選擇一個選項」「請輸入其他選項」—— AI 依 DS 既有句型定
  (`../Select/select.stories.tsx`「請選擇出貨倉庫」、`../Combobox/combobox.stories.tsx`「請至少選擇一個商品類別」、同一格的提示字「輸入其他選項」;題目由代理出,錯誤句以「選項」通稱),consumer 可經 `labels` 換字;
  焦點移到第一個出錯的控件(沒選 → 第一個圓 / 方框,「其他」→ 輸入格並帶錯誤框;只聚焦不置中捲動,產題守則 13)。清除與 aria 接線照規則 5 與 `../Field/field.spec.md`「驗證與 aria 屬性」;
  本卡沒有 Field context:`aria-errormessage` 掛在 radiogroup / 每個方框 / 輸入格(WAI-ARIA 1.2 不適用於 radio 與 group),複選群組另帶 `aria-invalid`(同 `../Checkbox/checkbox-group.tsx`)。
  選填單選題有選取時,footer 左側出現「清除選取」(user 2026-10-30 提案:「在使用者選了選項之後出現」;預選的建議解也算有選取、一打開就有 = AI 依 `../Select/select.spec.md`「Clearable」有值就顯示推導;
  tertiary sm,左 = 操作選取、右 = 提交,`../../patterns/overlay-surface/overlay-surface.spec.md`「選取類浮層的 footer 內容順序」):
  按了清掉答案與「其他」的字、鈕消失、焦點交給第一個圓(同 `../Select/select.spec.md`「Clearable」清除後焦點),右側的鈕不動;
  必答題沒有(「何時開 clearable」:必須有選擇不開),複選題沒有(方框本來就能取消)。
- 選項=**RadioGroup md 包裝不改造**(user 2026-09-01 原話(逐字)「以及你確認目前決策卡所用到的radio是md嗎?應該要md」(對話紀錄 b1e3fe19 第 48486 行)、「應該是拿既有元件去包裝」「而不應該動既有元件吧???然後我要你使用md size的radio」(原文兩行)(第 48602 行〔UD-B16〕);寫成「Popover all-sm 律之豁免」是 AI 的定位;footer 鈕維持 sm 守律);
  預選項(`defaultValue`,省略=第一項)由元件在 label 後加「(建議)」。
- 進出=淡入+下滑 8、`--motion-duration-overlay`。
- 字:卡上自帶的字全部經 `labels?: Partial<AgentDecisionCardLabels>` 換(× 的名字、上一題 / 下一題 / 送出、清除選取、「其他」與它的輸入格、(建議)、(選填)、三句錯誤訊息)。
  取值順序(每個鍵)= `labels` → I18nProvider 的 `agent-panel` 那一組(AgentPanel 家族共用的 componentKey;鍵 = `decision` + `AgentDecisionCardLabels` 的鍵首字大寫,例:`decisionCancel`、`decisionPrevious`、`decisionErrorOther` ——
  卡上的 `submit` / `cancel` / `next` / `other` 跟面板其他零件同字不同義,加前綴避開撞名)→ DS 預設中文(`../../lib/i18n/README.md`「Fallback chain」);
  中間那一層 2026-11-26 起(E11,與同家族 AgentThinking 一致),之前只吃 `labels`、照舊相容。閘 `scripts/tools/i18n-labels-override-invariant.mjs`(D 列;上一題與三句錯誤訊息在瀏覽器裡按「下一題 / 送出」後量)。
- A11y:`role="group"` + `aria-labelledby`;radiogroup / checkbox 原生鍵盤;必答單選題的 radiogroup 帶 `aria-required`(`../Field/field.spec.md`「SR 識別路徑」),複選群組是 `role="group"`、WAI-ARIA 1.2 的 `aria-required` 不適用,不帶。
  選填題的「(選填)」在題目那個元素裡,卡片 group、radiogroup 與複選 group 都以 `aria-labelledby` 指向它 —— 名稱含「(選填)」,讀屏跟題目一起念(複選群組沒有 `aria-required` 可報,只靠這幾個字)。

#### 產題守則(約束代理出題品質;標 ⚙ 者由元件 DEV 警告或渲染邏輯機械強制)

1. ⚙ **題數 1–3,每題必須改變代理下一步**;能一題就不問兩題;禁「計畫可以嗎?」類空問。
   ([Claude Agent SDK AskUserQuestion 1–4 題/次](https://code.claude.com/docs/en/agent-sdk/user-input),
   本 DS 收緊為 ≤3;[GOV.UK one thing per page](https://design-system.service.gov.uk/patterns/question-pages/))
2. ⚙ **一題一步**:一次只顯示一題;N≥2 才顯示小標「n / N」;第二題起可「上一題」回頭改答(答案保留),不可跳題。
   ([GOV.UK 需要才加簡單「Question 3 of 9」](https://design-system.service.gov.uk/patterns/question-pages/);
   [NN/g wizards 標出目前步、強制順序](https://www.nngroup.com/articles/wizards/))
3. ⚙ **題目=一句完整問句、以「?」結尾**;靠出題者自查(元件不警告):句內點名決策對象(「公告要用哪種語氣?」),禁「確定嗎?」「注意!」。
   選填題標 `optional`,「(選填)」由元件接在題目後(Header 條),代理不寫該字樣(DEV 警告)。
   ([Material 第 1 版(2014)對話框標題=問句或陳述、禁 Are you sure?](https://m1.material.io/components/dialogs.html):「Use a clear question or statement with an explanation in the content area」「Avoid apologies, ambiguity, or questions, such as “Warning!” or “Are you sure?”」;
   該頁自標「Material 1 is no longer maintained.」,Material 3 的對話框頁是單頁應用、2026-11-21 讀不到內文,未比對)
4. ⚙ **具名選項 2–4 個**(不含「其他」);>4 → 拆題。
   ([SDK 2–4 options](https://code.claude.com/docs/en/agent-sdk/user-input);
   [NN/g ≤5 用 radio](https://www.nngroup.com/articles/listbox-dropdown/);`../RadioGroup/radio-group.spec.md`「2-5 個選項且全部可見」)
5. ⚙ **選項標籤單行、≤10 字、無句尾標點**;靠出題者自查(元件不警告):同題平行結構、標籤說「選了會怎樣」,禁 A/B/C、「方案一」。
   ([Polaris ChoiceList:label based on what the option will do、無句尾標點](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/selection-and-input/choice-list.mdx))
6. ⚙ **每個具名選項附一行差異描述**:單句、無句號、不重複標籤、同題各選項比同一個維度(後果/取捨)。
   ([GOV.UK hint 單句無句號](https://design-system.service.gov.uk/components/radios/))
7. ⚙ **「其他」由元件附加、永遠最後**;代理不得自列「其他」;送出值=使用者文字(非「其他」二字);空字串不得前進。
   ([SDK:custom text as the answer value, not the word 'Other'](https://code.claude.com/docs/en/agent-sdk/user-input);
   [GOV.UK none 選項放最後](https://design-system.service.gov.uk/components/checkboxes/))
8. ⚙ **單選題必預選推薦解、推薦解排第一、「(建議)」由元件標**(代理不寫該字樣);推薦必是代理有證據的最佳解。
   例外:不可逆/安全/法律/身分稱謂類題 `noDefault` 不預選,把後果寫進描述。
   ([NN/g:pre-select the recommended when confident;例外 legal/presumptuous](https://www.nngroup.com/articles/radio-buttons-default-selection/);
   反例 [GOV.UK do not pre-select](https://design-system.service.gov.uk/components/radios/) 的顧慮是漏答/交錯答,本卡取 NN/g 立場,理由【AI 推導 2026-11-15,待 user 看過】:
   預選的建議**只有使用者按「下一題 / 送出」才成為答案** —— 那是一個明確的動作,按的時候建議項旁邊寫著「(建議)」(畫面上的字,觸控與不滑過去的人都看得到);
   一題一步,按「下一題」時眼前就是這一題,不會替還沒翻到的題目作答;不想要建議也不想選,按 ×(或 Esc)取消,**什麼都不送**(「關閉」條)。
   user 若覺得 × 改成取消之後不該再預選,屬於本條的產品決定,等 user 說)
9. **排序**:推薦第一;其餘常見→少見或邏輯序(小→大、保守→激進),禁字母序;「其他」最後。
   ([GOV.UK most-to-least common](https://design-system.service.gov.uk/components/radios/))
10. ⚙ **單選為預設;答案本質可複選才 `multiSelect`**(「要包含哪些章節?」):複選改 CheckboxGroup、選項不得互斥、
    **不預選**、仍附「其他」。([SDK multiSelect](https://code.claude.com/docs/en/agent-sdk/user-input);
    [GOV.UK checkboxes 不預選](https://design-system.service.gov.uk/components/checkboxes/))
11. ⚙ **× = 取消**(不送任何答案,預選的建議也不算;代理停下等使用者下一則訊息;不關對話):header × 與焦點在卡裡按 Esc 是取消的兩個入口
    (名字「取消」,見「關閉」條);
    代理端:收到取消不得自行假設答案、不得照建議接著做(本檔末「接 AI 的產品端」);
    footer 右側最多兩鈕(第一題只有 下一題|送出,之後 上一題/下一題|送出),左側只有選填單選題的「清除選取」。
    ([Material 第 1 版(2014)≤2 actions、肯定右否定左](https://m1.material.io/components/dialogs.html)(同上,第 1 版;「Affirmative actions are placed on the right side and continue the process.」):「Dialogs should not include more than two actions. A third action, such as “Learn more,” navigates away from the dialog, potentially leaving the task unfinished.」—— 上限是一般規則,「Learn more」只是舉例;
    本卡偏離它的只有第二題起左側的「清除選取」(第一題最多「清除選取」+「下一題」兩顆):user 2026-10-30 提案加的,排法依 overlay-surface footer 順序,不是 Material 放行的;[NN/g wizards allow exit midway](https://www.nngroup.com/articles/wizards/))
12. **題與題互不依賴**:後題不因前題答案改變;需要分支 → 下一回合另開一張卡。
    ([NN/g wizards self-sufficient steps](https://www.nngroup.com/articles/wizards/))
13. **每步不需捲動即可讀完**(面板寬內 4 選項+描述皆單行);描述過長=精簡,不截斷
    (`../Checkbox/checkbox.spec.md`「Clamp 政策」;ScrollArea 僅兜底)。
    **面板太矮、整張卡放不下時**:標題列與按鈕留著、選項區自己捲(高度上限 = 卡片底到面板頂,`./agent-decision-card-bounds.ts`【算法 AI 推導】);放得下時畫面不變。依據(同樣是對話裡要人決定的卡):[VS Code 提問卡](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/workbench/contrib/chat/browser/widget/chatContentParts/media/chatQuestionCarousel.css#L337-L360) 卡片有高度上限、中段 `.chat-question-body-scrollable` 捲,標題列與按鈕列 `flex-shrink: 0`;[Zed 授權卡](https://github.com/zed-industries/zed/blob/424843ec7fd80495be12ed3d7daaa4f4dbc4dacf/crates/agent_ui/src/conversation_view/thread_view.rs#L9952-L9983) 內容 `overflow_y_scroll`、按鈕在外面,原碼寫「so neither can push the permission buttons out of view」;[LobeHub 介入卡](https://github.com/lobehub/lobe-chat/blob/b242cc5d73b6994d702b835483d11222bc3fdf0d/src/features/Conversation/InterventionBar/index.tsx#L81-L95) `maxHeight` 50vh、按鈕放在固定的 `footer`。按鈕留著三家一致;標題列 VS Code 留著,Zed 的浮動列與 LobeHub 跟內容一起捲,本 DS 取 VS Code。
14. **內容真實**:題目與選項必是可辨識業務情境(檔名、頻道、客戶名);禁 Option A/B/C、Lorem(`AGENTS.md` mindset #4)。

#### 接 AI 的產品端:使用者取消之後(2026-11-15,A16)

卡片只管畫面;「取消」要真的讓代理停下,靠接 AI 的產品端在 `onCancel` 裡把結果正確交回 AI。三件事:

1. **交回固定訊號,不交答案**:把 `agentDecisionCancelMessage(questions)`(`agent-panel.tsx`,root 出口)當作這次提問的結果交給 AI —— 內容是「使用者取消、沒有任何答案(建議項也不算)、不要自行假設、停下等下一則訊息」,並列出被取消的題目。
   **不要**把預選的建議填成答案送回去(那是 2026-11-15 前 × 的做法)。文字是英文、不跟介面語系走:給模型讀的訊號,不是畫面文字。
   用 Claude Agent SDK 時,對 `AskUserQuestion` 的 `canUseTool` 回 deny + 這段訊號,**並帶上 interrupt**(Python `PermissionResultDeny(message=…, interrupt=True)`)——
   只回 deny + message 不保證停:官方文件「When denying, provide a message explaining why. Claude sees this message and may adjust its approach.」
   (<https://code.claude.com/docs/en/agent-sdk/user-input.md>),模型看到訊息後可能換個做法繼續;讓這一輪停下的是 `interrupt`,
   官方說明「Whether to interrupt the current execution」(<https://code.claude.com/docs/en/agent-sdk/python.md>,`PermissionResultDeny`;TypeScript 版的對應欄位這次沒讀到原文,不寫)。
   別家模型同理:當作那次工具呼叫的結果文字交回,並由產品端停止這一輪。
2. **代理這一輪停在這裡**:在使用者送出下一則訊息之前,不再自動開下一輪 —— 只靠訊號叫模型停不夠(見上一點),產品端要用 interrupt 或等價機制真的停,也不要替它接著跑。
   使用者下一句若是在回答剛才的問題,照一般訊息送 —— Agent SDK 文件另有一條:「Set `response` only when your UI lets the user dismiss the question card
   and type a general reply that isn't an answer to any specific question.」(同上頁;本卡的取消不帶文字,所以用上面的 deny + message,不用 `response`)。
3. **對話裡記一行取消**(範例:`../../stories-helpers/scene/agent-demo.tsx` `decisionCancelReceipt`「已取消,沒有送出任何答案。」【AI 推導 2026-11-15】),
   不畫決策回執表(沒有答案可列);焦點由面板交回輸入框(「收起後的焦點」)。

**為什麼是 DS 給訊號**【AI 推導 2026-11-15】:「取消 ≠ 用建議繼續」是本卡的行為定義,交回 AI 的字若讓每個產品各寫各的,只要有一家寫成「user skipped, use defaults」,
畫面說取消、代理卻照建議繼續 —— 就是 2026-11-15 前的問題換個地方發生。固定一份,產品端只負責把它交出去。

本檔修訂沿革(× 由「跳過」改「取消」前的舊行為與舊理由、2026-11-11 前收起後焦點的實測與一句引用的更正)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `calendar.spec.md`
- `color.spec.md`
- `layoutSpace.spec.md`
