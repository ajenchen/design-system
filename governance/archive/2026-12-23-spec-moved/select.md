# select.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Select/select.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔案行數說明(2026-07-14 的結論)

規則留在 `select.spec.md`「定位」。

行數說明(不是豁免標記,沒有任何工具會「准」它):行數上限以 `check_file_size_budget.sh` 的 case 表為準,select.spec.md走一般 spec 那一檔(超過 budget 只提醒;寫完超過 transition cap 而且這次變長才擋)。select.spec.md偏長是因為持有跨元件 SSOT「與 RadioGroup 的分界」與 3 筆拍板記錄(2026-07-13 D2 hidden-input mirror / 2026-05-21 D3 dual-mode / 2026-06-12 R2 open-pair 例外);2026-07-14 knowledge-prune P2 的結論是「殘餘超標內容全是 canonical,再砍必動 meaning」。

## 觸控裝置改走同一條實作的經過

規則留在 `select.spec.md`「單一路徑（不分裝置）」。

Select **只有一條實作**,觸控裝置看到的跟桌機一樣:同一個觸發欄位、同一套 SelectMenu 浮層(搜尋、選項的頭像 / 描述 / 分組都在)。規則與 user 原話的唯一住所 = `packages/design-system/src/components/Combobox/combobox.spec.md`「單一路徑（不分裝置）」;user 2026-12-22 對「Select 在手機上要不要留原生下拉」回:「我們當初不是有規範過不在意手機嗎？手機就是直接沿用桌機的 ui/ux？為何還要問我？」。在那之前觸控裝置走原生 `<select>`,已移除。

## 型別收窄、空值與必填的選型出處

規則留在 `select.spec.md`「原生表單參與」。

- **型別 = allowlist,不 extends 全開(2026-07-14 API 策展 D,原記 user 拍板全部收窄,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:`SelectProps` 只 `Pick<>` 有實作出口的原生屬性(`id`/`className`/`style`/`name`/`form`/`required`/`disabled`/`onFocus`/`onBlur`/`onKeyDown`/`aria-label`/`aria-describedby`/`aria-errormessage` + `data-*` passthrough);「型別承諾 ≠ 實作出口」者(`multiple`/`aria-labelledby`/`tabIndex` 等)不進型別,需要時先接線再入表 — 完整盤點依據見 `select.tsx` SelectProps docblock
- **空值 = `value=''`**:無選擇時送空字串,**不** default 第一項——採 MUI 式**單一 hidden input**而非 Radix BubbleSelect 完整 `<select>` option tree(後者無空 option 時 default 第一項,radix-ui/primitives issue #3521 documented footgun;2026-07-13 辯論結論)
**世界級對照**:MUI Select 非原生模式同步 opacity-0 hidden input 攜 `name`/`required`(官方測試涵蓋 required 阻止提交 + FormData 值,[github.com/mui/material-ui Select.test.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Select/Select.test.js))/ React Spectrum [HiddenSelect](https://github.com/adobe/react-spectrum/blob/main/packages/%40react-aria/select/src/HiddenSelect.tsx) / Headless UI Listbox `name` → [hidden input kept in sync](https://headlessui.com/react/listbox#using-with-html-forms)。也有做法是完全不送原生表單、只靠框架的表單狀態;本 DS 因型別已承諾 `name`/`form`/`required`,型別收了卻不生效比補鏡像更危險(同日辯論結論),故補鏡像。

## 2026-05-21 補上 uncontrolled 的理由與經過

規則留在 `select.spec.md`「Controlled / Uncontrolled dual-mode」。

**為什麼支援 dual-mode(非 controlled-only)**

- **React canonical**:`<input>` / `<select>` 原生兩模式並存,Radix / shadcn / MUI / Ant 共識 form-like primitive 必支援 dual-mode(shadcn https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L8-L11;MUI https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Select/SelectInput.js#L187-L191;Ant `defaultValue` / `value` https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/select/index.en-US.md#L72、#L116)
- **Consumer ergonomics**:簡單場景不該強制管 state(prototype / 一次性 form / a11y testing)
- **互斥規則消除 ambiguity**:`value !== undefined` 為 controlled signal,decisive 不模糊

**歷史**

原刻意 controlled-only(「內部狀態複雜易 race」);**2026-05-21 D3 audit** per Dim 26 verify + user 拍板(決策三照 AI 建議)補 `defaultValue` + 互斥 signal — 走既有 `useControllable` hook,`valueProp !== undefined` 為 controlled signal(M17 SSOT)。

**Open-pair 例外:open 軸維持 uncontrolled-only(2026-06-12 deep-audit R2 補)**

初始展開與關閉通知的家族規則見 `packages/design-system/src/components/Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

自建選單由元件協調觸發欄位與選單。開啟時，可搜尋欄位切換為輸入模式。關閉時，SelectMenu 透過 `onSearchChange('')` 通知欄位清空搜尋（`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」）。Enter、Space、ArrowDown 展開與 Esc 收起都必須完成這些切換，交由外層逐一回應容易遺漏。

## 三個常見誤解的舊寫法

規則留在 `select.spec.md`「即時 vs on-submit」。

**常見誤解**

**誤解**：「Select 只用於表單送出，即時套用應該用別的元件」。
**事實**：Select 的表單送出與即時套用都是正當用法。inline status dropdown 用 Select + 即時 onChange 是正當用法(選了就生效,沒有確認步驟)。關鍵是 onChange 的副作用清楚，不是 Select 本身。

**誤解**：「3-5 個選項一定要用 RadioGroup」。
**事實**：看容器與決策性質，不看數量。Toolbar 的 3 個 filter 必須是 Select / SegmentedControl（RadioGroup 不符 toolbar 視覺）；form 中 3 個付款方式用 RadioGroup（決策節點）。見「與 RadioGroup 的分界」。

**誤解**：「選項超過 N 個一定要開 searchable」。
**事實**：主判準是 label 性質，不是數量。見「Searchable 開啟判斷」。

## 開了搜尋之後欄位怎麼變的經過

規則留在 `select.spec.md`「Searchable 開啟判斷」。

**開啟時已選值怎麼顯示**(指標,不在這裡重寫):已選值讓位給搜尋輸入框 —— 打開還沒打字時,值以灰色提示疊在同一個位置(讀屏略過),一打字就消失,字從 `--field-px` 那條線開始,字刪光又回來(`select.tsx` `CustomSelectTriggerContent` 的 `showSelectedOverlay`)。規則住 `packages/design-system/src/components/PeoplePicker/people-picker.spec.md` §B「open + inline-search、選 1 人」列與 §E 提示字公式(「規則一句話」),Combobox 只選「不限」× 欄位內搜尋同一條(`packages/design-system/src/components/SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)。

**searchable 開關前後欄寬不變(2026-10-13,待辦 K7)**:打開時框裡換成搜尋輸入框,那一格的寬 = 關著時那一段值的寬(值的圖示 / `selectedItemRenderer` / Tag / 提示字,同一支函式畫的看不見的量尺)與打的字取大 —— 依內容寬(`width="hug"`)的欄位打開前後欄寬一樣,打的字比值寬才跟著長;有起始圖示時圖示與輸入處的間距同關著時(欄位外框的 gap)。修前打開就撐成原生輸入框的固有寬(PeoplePicker 單人依內容寬 151 → 204px),有起始圖示時字往左跳 8px。規則 `packages/design-system/src/components/Field/field-controls.spec.md`「寬度軸」;閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` K7 兩列。

**searchable × tag 模式的內距(2026-09-15 user 裁定)**:searchable 是單選、關閉時框裡仍是「輸入」語意,已選的 Tag 跟其他文字選項一樣貼 `--field-px`(12px),**不套** `fieldTagInsetX` 的四邊等距公式(那是非 searchable tag 模式與 Combobox 的);開啟時同一個框放搜尋輸入,套了會在開關之間跳 9px。code:`select.tsx` `!searchable && tagPadding[size]`。

## `display` 改名與選項顏色型別收窄的經過

規則留在 `select.spec.md`「顯示模式（`display` prop）」。

**命名 rationale**(2026-05-01 從 `'text'` 改 `'plain'`):跨元件 prop value 衝突防避 — `Button variant="text"` 表「無 chrome 文字按鈕」,跟 Select.display 的「純文字呈現」是兩個不同概念,共用 `'text'` 字面值會造成 consumer 認知衝突(命名三 test 第 3 條)。改 `'plain'` 後語意專屬:plain = 樸素文字呈現,對立 tag = 用 Tag 元件呈現。

**選顏色的選單 = 前綴色票 + 顏色名稱**(user 2026-12-22「為何顏色選單不能是文字選項前綴圖示是色票？放狀態點的選項不是也有類似設計嗎？」):選項的 `startContent` 放一顆圓色票,名稱是純文字;欄位上的已選值也是色票 + 名稱(上表「Value 前綴節點」)。
- 選的是**顏色本身**才用色票;選的是帶顏色的**分類**(狀態、類別)用 tag 模式(下節)。
- 色票大小同狀態點的選項:外框 = 圖示格、圓 = 圖示格 − 2,置中(`packages/design-system/src/components/Avatar/avatar.spec.md`「PresenceDot(公開零件)」)【AI 推導】。
- 色票的顏色 = 選了以後畫面上真的會出現的那一階,不另挑淡底【AI 推導】;色票不念,念的是名稱。
- 範例:Calendar「多個來源:會議、任務與公司活動」的「新增來源」→「顏色」。

**tag 模式**

- 用 Tag 呈現選中值,由觸發欄位開啟 SelectMenu
- edit 模式：Tag + ChevronDown + 可選 clear(可搜尋時打開換成搜尋圖示、關上換回,2026-12-09;規則住 `packages/design-system/src/components/Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段)
- readonly：Tag 顯示，**ChevronDown 不顯示**（純值、不可開選單）；disabled：Tag 顯示 + **ChevronDown 保留**（類型身份 indicator，fg-disabled），不可開選單
- **選項顏色 `tagVariant`**(2026-11-25 型別收窄):= Tag 的 `color`,只收 `CategoricalColor` —— `'neutral'` 或 12 個類別色相(唯一住所 `packages/design-system/src/tokens/categorical-color.ts`)。欄位上(編輯 / 唯讀 / 停用 / 檢視)與選單列都從同一個取值處拿顏色(`select.tsx` `optionTagColor`);沒給或認不得的值(JS、`as` 繞過型別):欄位上是 neutral Tag、選單列是純文字。修前型別收任何字串、內部再轉型成五色 —— 轉型只在型別層,執行期仍把原字串交給 Tag:13 個合法值本來就畫得出顏色,認不得的字讓 Tag 沒有底色。顏色是 Select 的 wrapper 專屬欄位,**不上擴到 SelectMenu primitive**(`select.tsx` `SelectOption` 上方的 M30 註解;Combobox / PeoplePicker 的 Tag 不畫類別色)【AI 推導 2026-11-25:Calendar 事件詳情「顏色」欄要用 Select 選出全部類別色(Calendar 規格事件詳情「內文欄位」表的「顏色」列),工程上選「留在 wrapper、只把型別收成 `CategoricalColor`」,消費端不必改用新欄位名】。對照表:`select.anatomy.stories.tsx` 色彩對照表「tag 模式的選項顏色(全部類別色)」,play 量每列 Tag 的底色 / 字色 = 該色 token;型別守門 = 同檔的 `@ts-expect-error`(`npm run typecheck:stories`,型別放寬回 string 就編不過)。

## 清除、`Backspace` 與焦點的經過

規則留在 `select.spec.md`「Clearable」。

**表單接線(`useFormValidation`,2026-10-01)**

`onBlur` 以**觸發欄位 + 它的清單浮層 = 同一個欄位**判定(`packages/design-system/src/lib/composite-field-focus.ts`,待辦總帳 N83):開啟時焦點搬進浮層(不可搜尋 → cmdk 殼;可搜尋 → 欄位內搜尋框)不算離開,`useFormValidation` 規則 2 的驗證只在真的離開時跑一次 —— 修前一開清單,必填錯誤就長出來(實測)。哪些情形算離開一次只住 `packages/design-system/src/components/Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a);判準由同時握著觸發欄位與浮層的 SelectMenu 掛(`onFieldBlur`)。`onKeyDown` consumer 先跑(dim-9 既有);規則 4 的 Esc 回復只在那一下歸欄位時動作:清單開著按 Esc 只關清單、值不動(`packages/design-system/src/lib/overlay-escape.ts`;`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。
`clearable` 在有值時顯示 clear 按鈕;可搜尋時只打了字(還沒有值)也顯示(2026-12-09)。何時出現、清什麼、清完收不收、讀屏名稱,全欄位家族一條,住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二;下列只記 Select 的落地。

- Clear 按鈕在 ChevronDown 左側
- 清除後回到 placeholder 狀態;可搜尋時打到一半的關鍵字一起清(2026-09-30,規則與三家查證住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」一鍵清空列)
- 只在 edit 模式顯示
- 清單開著時按它:**清完收起**(2026-12-09 起;單選 = 選了空值,跟選完一項一樣收起)。2026-12-09 前寫「反白回第一列」(K2),那條現在只管多選與下一條的 `Backspace`
- `clearable`(可搜尋與否皆同):關鍵字空白時按 `Backspace` = 清值(同 × 清的東西、反白回第一列、讀屏念「已移除『X』」;**清單不收**,與 × 不同 —— 打字中按 `Backspace` 就關清單太突兀,【AI 推導,維持現狀】);不可搜尋時 = 清單關著、焦點在欄位本身(開著時焦點在浮層裡,與不可搜尋的 Combobox 同一格;2026-10-21 前程式多了「可搜尋」的條件,不可搜尋 + 可清除按了不清,r1b fields F3);**沒開 clearable 時 `Backspace` 不清值** —— 必須有值的欄位 Backspace 不能做出 × 做不到的事(下方「何時開 clearable」)。規則與哪幾項是 AI 推導住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard `Backspace` 列(2026-10-07 待辦總帳 K1)
- **清除後焦點**:按鈕隨清除卸載 —— 焦點在它身上(鍵盤按 `Enter` / 空白、Chrome 滑鼠按下)時交回觸發欄位,不掉到 `body`;可搜尋而且浮層開著、欄位內搜尋框握著焦點時按它,清完收起、搜尋框隨收起卸載,焦點回觸發欄位(2026-12-09 前清單不收、焦點留在搜尋框)。交接只有一支 `packages/design-system/src/components/Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`(Combobox / TimePicker / DatePicker 同用);四種搜尋框位置的焦點表住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段。2026-09-30 前:鍵盤按「清除選取」後焦點落在 `body`(實測,PeoplePicker 單人「一鍵清空」)。

**何時開 clearable**：

## `loading` 拆成兩個參數的對照表

規則留在 `select.spec.md`「Loading」。

| Prop | 意思 | 指示 | SSOT |
|---|---|---|---|
| `loading?: boolean` | **這個值**在讀取 / 驗證 / 儲存(與 Input `loading` 同義) | 觸發點右側、ChevronDown 左邊放列圖示尺寸的 `CircularProgress`(`select.tsx` `chevronEl`;`iconSize` sm/md 16 / lg 20)+ 觸發點 `aria-busy`;選單照常可開可選、與選項多寡無關 | `packages/design-system/src/components/Field/field-controls.spec.md`「Loading state」 |
| `optionsLoading?: boolean` | **選項清單**在抓(2026-09-09 改名自 `loading`) | forward 給 SelectMenu,只在選單內;**觸發點不轉圈** | `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「Loading」 |

拆成兩個 prop 的理由:同一時刻兩顆轉圈的病根是同字兩義(見 select-menu.spec.md「Loading」的世界級對照);沿革原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**遠端搜尋**(`filterOption` / `onSearchChange` / `suggestions` / `suggestionsLabel` / `searchHintText`):原樣轉給 SelectMenu,規則與 user 原話住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「遠端搜尋」「Suggestions」。Select 自己只多一件:從建議選到的值 `selectedOpt` 同時回查 `options` 與 `suggestions`。

## 鍵盤與焦點的經過

規則留在 `select.spec.md`「A11y 預設」。

**ARIA / Pattern**:觸發點是容器 `<div>`,標記 `role="combobox"` + `aria-expanded` / `aria-haspopup="listbox"`,選項在浮層 listbox 裡;searchable 模式時容器內另放可打字篩選的 `<input>`(開啟時實際聚焦的元素,帶 `aria-activedescendant` 指向反白的選項,規則 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段;accessible name 直接接在 input 本身:有 Field label 時 `aria-labelledby` 指向之、consumer `aria-label` 優先,兩者皆無時 fallback「搜尋選項」——與 Combobox 搜尋框 `searchAriaLabel` 同 canonical；這顆 input 不寫 `tabIndex`,但它只在開啟時存在,開著按 Tab 由下方 Keyboard 的 Tab 列接管(選定 + 收起 + 走到下一格),所以不會變成第二個 Tab 停靠點 —— 與 Combobox 欄位內搜尋框 `tabIndex=-1`「單一鍵盤聚焦點」同一個結果,2026-10-07 補記)。由 Field wrapper 補 `aria-invalid` / `aria-required` / `aria-describedby` / `aria-errormessage`。
- Tab / Shift+Tab(選單展開時,searchable 與否皆同)— 選定反白那一項 → 收起 → 焦點落到觸發點的下一個 / 上一個可 Tab 元素(= 選單關著時從觸發點按 Tab / Shift+Tab 會到的那一格;在對話框 / 小面板裡則只在那一層裡走、到邊緣繞回;2026-09-25 前的實測行為 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。規則住 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」,W3C 出處見 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」(單選那一條);來源 = 待辦總帳 B11
**Focus**:欄位外框的焦點指示(含關閉時的觸發器、選單開著時、唯讀態)照 `packages/design-system/src/components/Field/field.spec.md`「A11y 預設」Focus 段,本元件不重述(owner = `ds-canonical/references/focus-canonical.md` 規則二「Field 家族控件本身」列 + 「唯讀的 Field 控件」列;本段重述時的兩次更正原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。打開時焦點去哪、開著點欄位關不關,全欄位家族一條,住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」(可搜尋 = 能打字:開著點欄位不關、打開時箭頭換成搜尋圖示,`packages/design-system/src/components/Field/field-controls.spec.md`「下拉箭頭」段)。Select 自己的部分:**選單開著時**可搜尋 → 焦點在欄位內的搜尋輸入框(插入點控件;滑鼠點選項與 `Enter` 相同,收起前焦點不離開它,`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段),不可搜尋 → 焦點搬進浮層;**關閉時**觸發器本身是焦點站(`tabIndex=0`,選完 / Esc 後 Radix 把焦點還給它;按 Tab 收起時焦點直接走到下一格,不回觸發器)。閘:`virtual-cursor-modality-invariant.mjs` G 段(Select / SelectMenu / PeoplePicker)、H 段(DatePicker / TimePicker / Combobox 觸發器);唯讀 `readonly-focus-pointer-invariant.mjs`。
