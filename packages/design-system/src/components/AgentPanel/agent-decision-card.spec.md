# AgentDecisionCard 設計原則(AgentPanel 家族;獨立 SSOT)

> **本 spec 是 AgentPanel 家族決策卡的獨立 SSOT**。家族定位 / 動畫的值 / 何時用 / 動畫總表 / Esc 與關閉語意 / 禁止事項住 `./agent-panel.spec.md`;程式碼在 `agent-panel.tsx`(`AgentDecisionCard` 與產題守則機械層 `warnDecisionRules`)。
>
> **Layout Family**:同 `agent-panel.spec.md`(self-contained 容器家族;決策卡繼承 Popover surface 配方 + SurfaceFooter,見下)。本檔不另立 family。

### 8. AgentDecisionCard(決策卡)

- 僅代理被阻擋、需人決策時出現;完全覆蓋輸入區、貼面板底。
- **外觀**:借 Popover surface 的配方(rounded-lg、border、陰影、compact header)與 SurfaceFooter,改四處:無下圓角;陰影自己一層(`elevation-200-apart`,`../../tokens/elevation/elevation.spec.md`「浮層共用樣式」);header 下、footer 上無分隔線;body 上下無內距、左右 `--layout-space-loose`。它沒有用 Popover 的外殼(把間距鎖在標準密度的是那個外殼),間距跟頁面密度走【AI 推導 2026-11-13】(沒有小標時標題列高:標準密度 45 / 寬鬆密度 53)。
- **上下間距**:題目 → 第一張選項卡、最後一張選項卡(有錯誤時是錯誤訊息)→ 按鈕,兩段都 = `--layout-space-tight`(標準密度 12 / 寬鬆密度 16),只由標題列與 footer 自己的內距給,body 不再加。選項卡雖然有框,整組算一組輸入控件,所以照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2 的「標頭 → element」、不走 `loose`;理由全文與量法住該檔規則 2「適用範圍與量法三點」(2)。【AI 推導 2026-11-13】閘:`scripts/gates/browser/header-first-gap-invariant.mjs`、`scripts/gates/browser/agent-decision-card-validation-invariant.mjs` 的 G 系列。
- **Header**:`[小標「n / N」(僅 N>1)][題目 text-body font-medium][×=取消]`;× 的名字(aria-label;icon-only Button 自動帶出同字 tooltip)=「取消」(`labels.cancel`);小標字樣、距題目與 × 的位置照 `../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」標題區(`SurfaceEyebrow`)。
- **選填題題目後加「(選填)」,必答題不變**(user 2026-11-10 選「標示:甲」):字由元件加(`labels.optionalSuffix`,DS 預設「(選填)」,consumer 可換英文),接在題目文字後、同一行同字級同色。只標少數那一邊,決策卡預設必答([GOV.UK](https://design-system.service.gov.uk/patterns/question-pages/)、[Carbon](https://carbondesignsystem.com/patterns/forms-pattern/) 同)。
- **選項卡**:每個選項 = 灰底卡 `bg-secondary rounded-md px-3 py-2`,卡內是既有元件 `SelectionItem` + RadioGroupItem(複選 = Checkbox),包裝不改造、尺寸 **md**(user 2026-09-01「應該是拿既有元件去包裝」「而不應該動既有元件吧???然後我要你使用md size的radio」);footer 的鈕維持 sm。
  上下行距只由卡給,`SelectionItem` 自帶的歸零(**py 0**,避免疊兩次);radio↔label 8、label↔description 2。單選的預選項(`defaultValue`,省略 = 第一項)由元件在 label 後加「(建議)」。
- **卡間距 8**:不跟密度變,也不改成跟上下一樣的 12 / 16 —— 同一題的選項彼此該比較近(2026-11-17 決策頁甲,user「都照你建議，你的理由合理」)。
- **整卡可點**:卡內任一點點一下 = 點控件一次(`ds-canonical/references/hit-area-canonical.md` 一-4「點下去等於點控件」)。控件與 SelectionItem 的 `<label for>` 照它們自己的轉發,「其他」輸入格的外框歸輸入格,其餘由卡轉給控件(`agent-panel.tsx` `pressOptionCard`;閘 `scripts/gates/browser/agent-decision-card-option-press-invariant.mjs`)。
  不把整卡改成 `<label>`:卡內已有 SelectionItem 的 label、`<div>` 與輸入格,違反 [WHATWG label 內容模型](https://html.spec.whatwg.org/multipage/forms.html#the-label-element)。
- **「其他」卡**永遠最後、**常駐 Input**(md 32;label 行框↔Input 8;左縮排 24 = radio 16 + gap 8,對齊 label;距卡右 / 下各 12)。整張高 81,一般卡 60。
  指標按進輸入格或開始打字即選中「其他」;**滑鼠/觸控點整張「其他」卡 → 自動聚焦 Input**(明確指向意圖)。
  鍵盤不搶焦點:只用 Tab 經過輸入格不改選取([WCAG 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html));用方向鍵或 Space 選中「其他」,焦點留在圓 / 方框上([APG radio](https://www.w3.org/WAI/ARIA/apg/patterns/radio/)),Tab 一步即到 Input。radio `aria-controls` 指向 Input。
- **選項卡滑過**:指標在整張卡的**任何位置**(內距、圓與字的空隙、說明文字、「其他」卡的輸入格),卡內的圓(複選是方框)照它自己被滑過的樣子變色(`../Checkbox/checkbox.spec.md`「狀態」Radio / Checkbox 表的 hover 列);**卡片灰底不換色**、字色不變、不新增顏色。卡與卡之間的 8 不屬任何卡,滑過不變、點了也不選。【AI 建議 2026-09-26,user 未另提】
  為什麼不換底色:DS 的單選 / 複選項目滑過時只有控件回應(`../SelectionControl/selection-item.spec.md`「為何無 ColorMatrix / StateBehavior」);命中區是整卡,所以整卡任何一點都讓控件回應。指在「其他」的輸入格上時圓照樣變,輸入格外框自己的滑過疊在上面(`../../tokens/color/color.spec.md`「Hover 換色配對總則」巢狀滑過段;套到控件變色是 AI 推導)。
  做法:控件把自己的 `hover:` 配對接到卡片群組 `group/agent-option`(`agent-panel.tsx` `OPTION_RADIO_HOVER` / `OPTION_CHECKBOX_HOVER`),逐條鏡射 `../RadioGroup/radio-group.tsx` 與 `../Checkbox/checkbox-box.tsx` 的 hover 行,那兩處改色時同步改。
- 關閉:header × 恆渲染,= **取消**(`onCancel()`,**不帶任何答案** —— 預選的建議也不算使用者選的;預選只有按「下一題 / 送出」才成為答案)。
  卡片收起,代理停下、等使用者下一則訊息(接 AI 的產品端怎麼做見本檔末「接 AI 的產品端」)。footer 沒有跳過 / 取消鈕。方向來自 user 2026-11-11(問句,AI 同意並照做):「我覺得不要取決於我們的文字來定義我們的功能吧？ 我覺得我們的x其實才是取消和esc之類的吧？跟claude code比較像吧」;名字用「取消」二字、Esc 的層次、回執那一行、給 AI 的訊號、參數名,是 AI 依這句落地的細節【AI 推導 2026-11-15】;[MCP 徵詢規格](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2025-06-18/client/elicitation.mdx)也把 `cancel` 跟回答分開。
  **Esc = 同一個動作**:焦點在卡片裡按 Esc → 取消。照 `../../../ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層」算一層:焦點不在卡片裡不算(Esc 照面板原本的規則);卡片裡開著更內層(滑過 × 浮出的提示)先關那一層;輸入法組字中只取消選字;取消卡片之後再按 Esc,並排時什麼都不關,浮層時才關面板(`./agent-panel.spec.md`「Esc 與關閉語意」)。機制:卡片根宣告 `data-escape-layer`(`../../lib/overlay-escape.ts`;`agent-panel.tsx` `onCardKeyDown`)。
  **點外面不關**【AI 推導 2026-11-15】:卡片不是浮層,只蓋住輸入區;使用者回頭捲對話、點訊息工具列是在讀,不是要取消。
  `onCancel` / `onSubmit` 為必填 prop:卡片沒有內建行為,沒傳 = 按了沒反應、使用者離不開這張卡(閘 `scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs`,同一支也守 `onCancel` 不帶參數)。
  **為什麼叫 `onCancel`**:同 DS 既有的「放棄、不提交」(`../Field/field-edit-keys.ts`、`../DataTable/cell-registry.tsx`)與 [Ant Design Modal](https://github.com/ant-design/ant-design/blob/master/components/modal/index.en-US.md)、[React Spectrum AlertDialog](https://react-spectrum.adobe.com/react-spectrum/AlertDialog.html)。`onDismiss` 是忽略通知、不影響流程(這裡會讓代理停下),`onClose` 是關閉浮層(卡片不是浮層),都不合。舊名 `onSkip` / `labels.skip` 是「拿建議繼續」,語意不同,**不留舊名當別名**。
- **收起後的焦點**:送出 / 取消之後 consumer 卸載卡片 —— 焦點在卡片裡時交給**面板的對話輸入框**(`AgentPromptInput` 的輸入格),不掉到 body(`../../../ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 body」)。落點【AI 推導】:卡片收起後露出來的就是輸入框,使用者下一步是看代理怎麼接、或自己再打一句。
  不動的情況:焦點本來就不在卡片裡;consumer 送出後沒有卸載卡片(例如換成讀取中);面板外單獨用卡片、或面板裡沒有輸入框。
  **輸入框比卡片晚出現**(卡片收起後才畫輸入框)時,輸入格一出現就接手 —— 只在那時焦點仍在 body 才接;使用者已經自己把焦點帶去別處就作廢,不搶。
  做法:`agent-panel.tsx` `AgentComposerContext`(`handOffFocusToComposer` / `claimPendingComposerFocus`),交接走 `../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`;閘 `scripts/gates/browser/agent-decision-card-clear-invariant.mjs` O14f / O28f / O29f / O30。
- **步進**:**一題一步**,footer 右側:第一題只有「下一題」(只有一題的卡 =「送出」);第二題起「上一題」+「下一題」、末步「送出」;主鈕靠右、每一題同一個位置。
  **上一題**保留答案([GOV.UK Back link](https://design-system.service.gov.uk/components/back-link/) 同)。從第二題回第一題時那顆鈕跟著卸載,焦點在它身上就交給第一題的選項入口(單選 = 已選的圓、沒選 = 第一個圓;複選 = 第一個方框),不掉到 body【落點 AI 推導:按上一題 = 要改上一題的答案】。
  「下一題」/「送出」恆可按,只有一題時也是(不走 `../Field/form-validation.spec.md`「Submit Button 狀態」的「只有一個」那一列),只在按下時驗這一題(「其他」要不要填看「其他」選了沒 = 跨欄位,照 `../Field/form-validation.spec.md` 規則 9):沒選或「其他」空白 → 不前進、出錯誤;選填題沒選不算錯,照常前進,值為空字串。
- **錯誤**:`FieldError` 放在最後一張選項卡之後,**距離 = 卡間距 8**(user 2026-10-29 原話「此外決策卡是否next/submit按鈕都不應該disable?然後點擊這些按鈕若有出錯 應該用跟 field 的 error msg 一樣的字放在最後一個選項的後面跟最後一個選項距離=選項跟選項之間的距離？你覺得如何？」—— 問句,照提案落地)。文案「請選擇一個選項」「請至少選擇一個選項」「請輸入其他選項」由 AI 依 DS 既有句型定,consumer 可經 `labels.errorSingle` / `errorMulti` / `errorOther` 換字。
  焦點移到第一個出錯的控件(沒選 → 第一個圓 / 方框,「其他」→ 輸入格並帶錯誤框;只聚焦不置中捲動)。什麼時候清掉錯誤照 `../Field/form-validation.spec.md` 規則 5,aria 接線照 `../Field/field.spec.md`「驗證與 aria 屬性」;本卡沒有 Field context:`aria-errormessage` 掛在 radiogroup / 每個方框 / 輸入格(WAI-ARIA 1.2 不適用於 radio 與 group),複選群組另帶 `aria-invalid`(同 `../Checkbox/checkbox-group.tsx`)。
- **清除選取**:選填單選題有選取時,footer 左側出現「清除選取」(user 2026-10-30 提案:「在使用者選了選項之後出現」;預選的建議解也算有選取、一打開就有【AI 推導:依 `../Select/select.spec.md`「Clearable」有值就顯示】;tertiary sm,左 = 操作選取、右 = 提交,`../../patterns/overlay-surface/overlay-surface.spec.md`「選取類浮層的 footer 內容順序」):
  按了清掉答案與「其他」的字、鈕消失、焦點交給第一個圓(同 `../Select/select.spec.md`「Clearable」清除後焦點),右側的鈕不動;
  必答題沒有(「何時開 clearable」:必須有選擇不開),複選題沒有(方框本來就能取消)。
- 進場=淡入+從下方 8px 往上滑到定位、`--motion-duration-overlay`;減動作時不播。收起時直接消失,沒有退場動畫。
- 字:卡上自帶的字全部經 `labels?: Partial<AgentDecisionCardLabels>` 換(× 的名字、上一題 / 下一題 / 送出、清除選取、「其他」與它的輸入格、(建議)、(選填)、三句錯誤訊息)。
  取值順序(每個鍵)= `labels` → I18nProvider 的 `agent-panel` 那一組(鍵 = `decision` + `AgentDecisionCardLabels` 的鍵首字大寫,例:`decisionCancel`、`decisionErrorOther`;加前綴是避開面板其他零件的同字鍵)→ DS 預設中文(`../../lib/i18n/README.md`「Fallback chain」)。閘 `scripts/tools/i18n-labels-override-invariant.mjs`。
- A11y:`role="group"` + `aria-labelledby`;radiogroup / checkbox 原生鍵盤;必答單選題的 radiogroup 帶 `aria-required`(`../Field/field.spec.md`「SR 識別路徑」),複選群組是 `role="group"`、WAI-ARIA 1.2 的 `aria-required` 不適用,不帶。
  選填題的「(選填)」在題目那個元素裡,卡片 group、radiogroup 與複選 group 都以 `aria-labelledby` 指向它 —— 名稱含「(選填)」,讀屏跟題目一起念(複選群組沒有 `aria-required` 可報,只靠這幾個字)。

#### 產題守則(約束代理出題品質;標 ⚙ 者由元件 DEV 警告或渲染邏輯機械強制)

1. ⚙ **題數 1–3,每題必須改變代理下一步**;能一題就不問兩題;禁「計畫可以嗎?」類空問。
   ([Claude Agent SDK AskUserQuestion 1–4 題/次](https://code.claude.com/docs/en/agent-sdk/user-input),
   本 DS 收緊為 ≤3;[GOV.UK one thing per page](https://design-system.service.gov.uk/patterns/question-pages/))
2. ⚙ **一題一步**:一次只顯示一題;N≥2 才顯示小標「n / N」;第二題起可「上一題」回頭改答(答案保留),不可跳題。
   ([GOV.UK 需要才加簡單「Question 3 of 9」](https://design-system.service.gov.uk/patterns/question-pages/);
   [NN/g wizards 標出目前步、強制順序](https://www.nngroup.com/articles/wizards/))
3. ⚙ **題目=一句完整問句、以「?」結尾**;靠出題者自查(元件不警告):句內點名決策對象(「公告要用哪種語氣?」),禁「確定嗎?」「注意!」([Material 第 1 版(2014)對話框](https://m1.material.io/components/dialogs.html) 同)。
   選填題標 `optional`,「(選填)」由元件接在題目後(Header 條),代理不寫該字樣(DEV 警告)。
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
   **一送出就會執行、而且不可逆的題目,「送出」之後還要再跳一次確認**(例:「要永久刪除哪一個客戶?」):產品開 `Dialog`
   (`../Dialog/dialog.spec.md`「何時用」破壞性動作確認;最後一顆鈕寫出那個動作、`primary` + `danger`),按了那一顆才執行,取消就不執行 ——
   「送出」兩個字看不出按下去就會刪。可以復原的,或送出後代理還不會動手的,不用多這一次。這一步由產品做,元件不警告【AI 推導】。
   ([NN/g:pre-select the recommended when confident;例外 legal/presumptuous](https://www.nngroup.com/articles/radio-buttons-default-selection/))
   [GOV.UK 主張不預選](https://design-system.service.gov.uk/components/radios/),怕的是漏答;本卡不會:建議項寫著「(建議)」,**只有使用者按「下一題 / 送出」才成為答案**,一題一步、按的時候眼前就是這一題,不想選可以按 × 取消、什麼都不送【AI 推導 2026-11-15,待 user 看過】。
9. **排序**:推薦第一;其餘常見→少見或邏輯序(小→大、保守→激進),禁字母序;「其他」最後。
   ([GOV.UK most-to-least common](https://design-system.service.gov.uk/components/radios/))
10. ⚙ **單選為預設;答案本質可複選才 `multiSelect`**(「要包含哪些章節?」):複選改 CheckboxGroup、選項不得互斥、
    **不預選**、仍附「其他」。([SDK multiSelect](https://code.claude.com/docs/en/agent-sdk/user-input);
    [GOV.UK checkboxes 不預選](https://design-system.service.gov.uk/components/checkboxes/))
11. ⚙ **× = 取消**(不送任何答案,預選的建議也不算;代理停下等使用者下一則訊息;不關對話):header × 與焦點在卡裡按 Esc 是取消的兩個入口(「關閉」條);
    代理端:收到取消不得自行假設答案、不得照建議接著做(本檔末「接 AI 的產品端」);
    footer 右側最多兩鈕(第一題只有 下一題|送出,之後 上一題/下一題|送出),左側只有選填單選題的「清除選取」。
    ([Material 第 1 版(2014)≤2 actions、肯定右否定左](https://m1.material.io/components/dialogs.html);第二題起加上「清除選取」會有三顆,是 user 2026-10-30 提案加的、不是 Material 放行的;[NN/g wizards allow exit midway](https://www.nngroup.com/articles/wizards/))
12. **題與題互不依賴**:後題不因前題答案改變;需要分支 → 下一回合另開一張卡。
    ([NN/g wizards self-sufficient steps](https://www.nngroup.com/articles/wizards/))
13. **每步不需捲動即可讀完**(面板寬內 4 選項+描述皆單行);描述過長=精簡,不截斷
    (`../Checkbox/checkbox.spec.md`「Clamp 政策」;ScrollArea 僅兜底)。
    **面板太矮、整張卡放不下時**:標題列與按鈕留著、選項區自己捲(高度上限 = 卡片底到面板頂,`./agent-decision-card-bounds.ts`【算法 AI 推導】);放得下時畫面不變。對話裡要人決定的卡,按鈕都留在外面:[VS Code](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/workbench/contrib/chat/browser/widget/chatContentParts/media/chatQuestionCarousel.css#L337-L360)、[Zed](https://github.com/zed-industries/zed/blob/424843ec7fd80495be12ed3d7daaa4f4dbc4dacf/crates/agent_ui/src/conversation_view/thread_view.rs#L9952-L9983)、[LobeHub](https://github.com/lobehub/lobe-chat/blob/b242cc5d73b6994d702b835483d11222bc3fdf0d/src/features/Conversation/InterventionBar/index.tsx#L81-L95);標題列只有 VS Code 留著,本 DS 取 VS Code。
14. **內容真實**:題目與選項必是可辨識業務情境(檔名、頻道、客戶名);禁 Option A/B/C、Lorem(`AGENTS.md` mindset #4)。

#### 接 AI 的產品端:使用者取消之後(2026-11-15,A16)

卡片只管畫面;「取消」要真的讓代理停下,靠接 AI 的產品端在 `onCancel` 裡把結果正確交回 AI。三件事:

1. **交回固定訊號,不交答案**:把 `agentDecisionCancelMessage(questions)`(`agent-panel.tsx`,root 出口)當作這次提問的結果交給 AI —— 內容是「使用者取消、沒有任何答案(建議項也不算)、不要自行假設、停下等下一則訊息」,並列出被取消的題目。**不要**把預選的建議填成答案送回去。文字是英文、不跟介面語系走:給模型讀的訊號,不是畫面文字。
   用 Claude Agent SDK 時,對 `AskUserQuestion` 的 `canUseTool` 回 deny + 這段訊號,**並帶上 interrupt**(Python `PermissionResultDeny(message=…, interrupt=True)`,[文件](https://code.claude.com/docs/en/agent-sdk/python.md);TypeScript 版的對應欄位這次沒讀到原文,不寫)。只回 deny + message 不保證停,模型看到訊息可能換個做法繼續([文件](https://code.claude.com/docs/en/agent-sdk/user-input.md))。
   別家模型同理:當作那次工具呼叫的結果文字交回,並由產品端停止這一輪。
2. **代理這一輪停在這裡**:在使用者送出下一則訊息之前,產品端用 interrupt 或等價機制真的停,不自動開下一輪、也不替它接著跑。使用者下一句若是在回答剛才的問題,照一般訊息送(Agent SDK 的 `response` 欄是給「關掉卡片並打一段話」用的,本卡的取消不帶文字,不用它)。
3. **對話裡記一行取消**(範例:`../../stories-helpers/scene/agent-demo.tsx` `decisionCancelReceipt`「已取消,沒有送出任何答案。」【AI 推導 2026-11-15】),不畫決策回執表(沒有答案可列);焦點由面板交回輸入框(「收起後的焦點」)。

**為什麼是 DS 給訊號**【AI 推導 2026-11-15】:「取消 ≠ 用建議繼續」是本卡的行為定義;交回 AI 的字若讓每個產品各寫各的,只要有一家寫成「user skipped, use defaults」,就變成畫面說取消、代理卻照建議繼續。

本檔修訂沿革(× 由「跳過」改「取消」前的舊行為與舊理由、2026-11-11 前收起後焦點的實測與一句引用的更正)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/agent-decision-card.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `calendar.spec.md`
- `layoutSpace.spec.md`
