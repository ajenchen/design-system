#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#驗證時機 「1. **Focus 中不顯示錯誤**——即使輸入內容不合法,focus 狀態不驗證、不顯示 error」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#驗證時機 「2. **Blur 時驗證**——使用者離開 field 後才顯示 error」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#驗證時機 「4. **Escape 取消**——回復原值，不觸發驗證。」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#驗證時機 「5. **開始編輯時立即清除 error**——不論新輸入合法與否,只要欄位被編輯就移除 error 視覺」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#驗證時機 「6. **Blur 時重新驗證**——離開欄位後重新判斷,如仍不合法則再次顯示 error」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#Submit 驗證 「7. **Submit 驗證全部**——點擊 submit 時對所有欄位執行驗證(不依賴個別 field 的 blur 狀態)。」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#Submit 驗證 「8. **Anchor 到第一個錯誤**——若有任何欄位出錯,scroll 並 focus 到**被送出的那張表單裡**的第一個錯誤欄位」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#Submit 驗證 「多次 submit 重試時,每次都先清掉這張表單上一次的錯誤(格式、字數、業務三種),再重新驗證全部欄位並重新計算「第一個錯誤」(rule 7 的自然結果),不保持上次 anchor 位置」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#可執行層 「**`<form>` 裡有瀏覽器自己會驗的欄位**(例:`type="email"`)**時,`<form>` 加 `noValidate`**【AI 推導】:不加的話瀏覽器先跳它自己的提示、擋下送出」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#Submit 驗證 「**停用、唯讀的欄位不驗**【AI 推導】:使用者改不了的欄位不能擋住送出。」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#Footer 按鈕 「留著接著改的(分頁或左導覽設定的某一頁、並排面板、右側面板、頁面)→ 不關、Toast 回報」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#Footer 按鈕 「切到同一個對話框的別頁(改到一半的值要留著)」
 * @implements packages/design-system/src/components/NumberInput/number-input.spec.md#邊界案例 「**Invalid input**(non-numeric):input 為 `type="text" inputMode="decimal"`,onChange 先去掉前後空白、再以 `Number(raw)` parse,讀不懂時去掉小數點前面這個 `locale` 的千分位符號再讀一次(`1,234` → 1234;出處見下方「千分位」),仍不是有限的數(NaN、`Infinity`、`1e999`)時忽略不觸發 `onChange`(value 維持原值);搭配 Field validation 渲 error variant(`aria-invalid="true"` + wrapper `border-error`(hover 時 `border-error-hover`)+ 下方 error message)。」
 * @implements packages/design-system/src/components/NumberInput/number-input.spec.md#邊界案例 「value 面語意不變:`''` / `'-'` 視為 `null`;只有空白也是沒填 = `null`(同 `../Field/form-validation.spec.md` 對「沒有值」的定義),不是 0。」
 * @implements packages/design-system/src/components/NumberInput/number-input.spec.md#邊界案例 「**Empty(null / undefined / 空字串)**:view / readonly / disabled 畫半形 `-`(同「View」)」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#錯誤說明 「開始打字、按清除 ×、Esc 還原原值時跟紅框一起消失(第 2 點);使用端換了 `value` 時也一起消失 —— 紅框說的是舊草稿,框裡已經是新的值。」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「Field 的 `id` 只給第一個控件;其餘用自己的 id,名字由 `aria-labelledby` 接欄位標籤。」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「使用端自己給的 `id`、`aria-label`、`aria-labelledby` 一律優先;原生控件(輸入框、勾選框、開關)有自己的原生 `<label>`(`htmlFor` 指到它或包住它)時也以那個標籤為準。」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「只給焦點,不打開選單、不切換;停用的不給」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「它是第一個控件時,標籤指它的 `id`,點標籤一樣到它;`id` 換掉、控件重掛都跟著。`FieldLabel` 自己寫了 `htmlFor` 照寫的。」
 * @implements packages/design-system/src/components/Field/field.spec.md#一個 Field 放一組控件 「產品給標籤的 `onClick` 先跑,擋了預設就不交」
 * @implements packages/design-system/src/components/Field/field.spec.md#產品自己寫的控件怎麼接 aria-*(2026-11-26) 「說明包在自己的小元件或 `div` 裡,控件一樣接得到。」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#A11y 預設 「朗讀區還沒開始聽時發的(例:寫在 `<Toaster>` 前面的元件一掛上就發),開始聽時補念還開著的,同一級有好幾則就接成一句」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#null / undefined 值 「打字會寫回,`form.reset()` 歸位**現在的** `defaultValue`:切過檢視、換過 `defaultValue`、或在換畫面的同一次更新裡送都算;被取消的 reset 不算」
 * @gate-contract
 *   保證: useFormValidation(packages/design-system/src/components/Field/use-form-validation.ts)真的照
 *        form-validation.spec.md 的規則 1 / 2 / 4 / 5 / 6 / 7 / 8 動作 —— 用真鍵盤、真滑鼠、觸控在欄位同名的幾張表單上逐條走
 *        (每一列見下方「判定表」):錯誤會顯示也會清掉、Escape 回原值、送出失敗時焦點只落在被送出那張表的第一個錯誤、
 *        打了不合法的值直接按下方的按鈕時,錯誤長出來不會把這一下 click 推離那顆按鈕;原生拖曳之後「按著」不會卡住。
 *   紅: 任一條不符 → 逐條點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個修掉的根因(hook、欄位自己的值與錯誤、一個 Field 放一組控件、對話框 / 送出鈕焦點 / Toast、設定表單,見下方
 *        「突變」與 MUTANTS),每個突變都必須**剛好**紅它負責的那幾條(多紅少紅都算量具不可信),契約列每一條都要被某個突變弄紅過。
 *   綠: 現行 hook 每條都量到且符合,且對照列(C2 剛掛載就空送出看得到錯誤、C3 第一張表的焦點搬家、
 *        C5 只清被編輯那欄、C6 改成仍不合法再離開錯誤回來、C9 reset 清空、C8b / C8c 那一下送出真的有跑驗證)
 *        在現行 hook 與每個突變上都綠 ——
 *        證明量具看得到錯誤、看得到焦點,紅燈不是量具壞了。harness 載不起來 / 找不到欄位 / 版面或焦點等不到靜止
 *        = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-10-01 新增(待辦總帳 N65)。修正前的 hook 以 `--hook=<修正前的檔案>` 跑,R2 / R4a / R4b / R5 / R6 / R7 / R8 / R8b / R8c
 *        全紅 —— 那就是它的天然對照組;同日第一版修法(只以 `<form>` 界定)只紅 R8b(當天實跑紀錄在待辦總帳 N65 列)。
 *        同日下午(待辦總帳 N64 / N68 / N69 / OE29)加 `--root=<整棵原始碼>`:突變與對照組不再只限 hook —— Dialog / Popover / Button 的原始碼、
 *        三則表單 story 都打進 harness(scripts/lib/ds-source-harness.mjs);修改前的基準樹(git archive)跑 `--root=` 剛好紅下方十列新契約、舊列全綠(2026-10-07 加 T-dialog / T-sheet 後是十二列,同樣只紅新契約)。
 *        同日加規則 2 × 滑鼠 / 觸控那幾列(待辦總帳 N67):第一輪修好、還沒有延後的 hook 以 `--hook=` 跑,剛好紅 R2d-submit / R2d-touch /
 *        R2d-cancel / R2d-footer(實跑紀錄在待辦總帳 N67 列)。context 開 hasTouch 才點得了觸控;滑鼠與鍵盤照常。
 *        同日驗證抓到延後的第一版把原生拖曳卡成「一直按著」(R2d-drag):那一版以 `--hook=` 跑剛好只紅 R2d-drag。
 *        筆那兩段用 CDP `Input.dispatchMouseEvent` 的 pointerType 'pen'(Playwright 沒有筆的 API)。
 *
 * ── 判定表(契約列)──
 * R2 打字後離開才驗,錯誤真的顯示;
 * 規則 2 × 滑鼠 / 觸控(待辦總帳 N67:錯誤訊息在按下與放開之間長出來、把下方的按鈕推走,這一下 click 落空):
 *   R2d-submit 打了不合法的值直接用滑鼠按「送出」→ 這一下落在送出鈕上(計數 1)、送出全驗、焦點落在這張表的第一個錯誤;
 *   R2d-touch 同一件事用觸控點一下(觸控的焦點在補發的 mousedown 才移動,在 touch 的 pointerup 之後);
 *   R2d-footer 同一件事在沒有 `<form>` 的 footer「建立」(WM 對話框寫法、沒打字就按 —— N67 記的修正前就有的版本);
 *   R2d-cancel 按的是欄位下方的「重設」(取消類)→ 這一下落在它上面、表單清空,延後的驗證沒有在清空的表單上補報錯;
 *   R2d-tab 鍵盤離開(Tab)照舊當場驗、當場把送出鈕往下推(延後只給按著的指標);
 *   R2d-later 按在空白處 → 放開後錯誤照樣出現(延後不是丟掉);
 *   R1-refocus 按的是把焦點放回欄位的「清除」鈕 → 延後的驗證不在焦點回來的欄位上報錯(規則 1);
 *   R2d-drag 按住表單上方的連結拖一段再放開(原生拖曳:dragstart → pointercancel → dragend,沒有 mouseup、沒有 click)
 *     → 放開後錯誤出現;接著鍵盤回到欄位改成仍不合法、按 Tab → 錯誤當場出現(「按著」的狀態沒有卡住)。三段都要成立:
 *     滑鼠;筆(Chromium 取消的是 mouse#1、不是按下的筆);筆拖一個拖曳開始就被移出頁面的連結(dragend 到不了 window);
 * R4a Escape 把改過的值寫回初始值、表單回到沒改過(更新表單送出鈕再度停用);
 * R4b Escape 在出過錯的欄位:值回初始值(R4b-value)、不驗證、錯誤不留著(R4b-error);
 * R5 已出錯的欄位一編輯,錯誤立刻消失(不等離開);R6 改成合法再離開,錯誤不再出現;
 * R7 全部改對後送出 → onSubmit 跑一次、整張表沒有任何殘留錯誤;
 * R8 送出失敗時焦點落在「被送出的那張表」的第一個錯誤欄位,不是 DOM 較前面那張表的同名欄位 —— 三種送法:
 *   R8 `<form onSubmit={form.handleSubmit}>`;R8b 沒有 `<form>`、footer 按鈕 `onClick={() => void form.handleSubmit()}`
 *   不帶 event(WM 16 支表單全是這個寫法);R8c 沒走 getInputProps 的控件(勾選框用 setFieldValue 自接、自己寫 name),
 *   只能靠被送出的 `<form>` 界定。
 * 對話框裡的表單(2026-10-01 下午;規則 keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」「按了之後自己變停用」「關了之後焦點去哪」):
 *   R-return 受控、沒有 DialogTrigger 的 Dialog 用 Esc 關閉 → 焦點回到開啟它的按鈕(不是 body);
 *   R4-dialog 對話框裡改過的欄位按 Esc → 值回復、對話框**不關**;再按一下才關;
 *   R4-one-layer 可打字的 DatePicker 值改過、日曆開著按 Esc → 只關日曆、值不動、對話框不關;再按 → 值回復;再按 → 關;
 *   R8-stale 送出收到業務錯誤(掛在沒有 validate 的「代號」)→ 只改名稱再送出成功,代號的錯誤不留著(規則 8「每次都先清掉上一次的錯誤」);
 *   R7-locked 停用、唯讀的欄位不擋送出(畫面 field-family):停用、唯讀的框字數都超過上限、負責人鎖著沒有值 → 送得出去、沒有錯誤;
 *     同一張表解鎖後再送 → 三欄都報錯、送不出去(對照:量具看得到這三種錯);
 * 欄位自己的值與錯誤(同一張畫面 field-family;2026-12-22):
 *   N-blank NumberInput 全選按空白 → onChange(null),不是 0;N-finite 打 Infinity / 1e999 → 不呼叫 onChange(CN 對照:打 12 → 12);
 *   N-grouped 逐字打 1,234 離開 → 1234;貼上帶千分位的照這個語系讀,只剩千分位、小數點後面又有的不送,千分位是「.」的語系 1.5 仍是 1.5;全形「１，２３４」「1。5」當成半形讀;
 *   N-empty 沒有值(null / undefined / 空字串)× view / readonly / disabled × 有「$」「%」/ 沒有 → 都是「-」;0 照樣是「$0」「0%」;
 *   L-external LinkInput 打錯 → 紅框與說明出現(按別處離開的,這一下按完才出現),使用端換 value → 消失(空欄位打錯、按鉛筆改錯兩種);焦點還在輸入框時換成合法網址 → 焦點在鉛筆,不掉到 body;
 *   L-late 空的 LinkInput 打了網址離開(點別處 / Tab / Enter),產品晚換值或不收 → 打的字留著、沒有紅框,換了值才變連結;
 * 一個 Field 放一組控件(畫面 field-group;field.spec.md 同名段,2026-12-22):
 *   G-one-id 輸入框跟每一種控件放同一格(下面 GROUP_SECONDS;編輯、唯讀、停用)→ 整頁沒有重複的 id、每個控件的讀屏名稱都對、點標籤焦點到第一個;
 *   G-own-name 自帶 aria-label 的四種觸發欄位 / 輸入框 → 名稱是自己的,不被欄位標籤蓋掉;
 *   G-own-label 自己帶 id 又有原生標籤、原生標籤包住第二個控件 → 念自己的標籤;只帶 id 沒有標籤 → 照接欄位標籤;
 *   G-takeover 第一個控件卸載 → 第二個接手 Field 的 id,點標籤焦點到它;
 *   G-description 說明直接放、包在自己的小元件或 div 裡、兩段、自己給 id、有字數計數 → 控件指到的 id 都在畫面上、各只有一個,念的順序 = 畫面上的順序;沒有說明 → 不指;
 *     包起來的第一次畫出來就接好;後來才出現 / 收掉時跟著接上 / 拿掉,打到一半的字還在(field.spec.md「驗證與 aria 屬性」);
 *   G-first 前面的控件後來才出現、第一個控件用 key 重掛、兩個控件換位置(Field 有重繪、沒重繪各一種)、第一個自己收掉而後來插進來的排在第二 → Field 的 id 都在畫面上的第一個,沒有重複的 id,點標籤焦點到它;
 *   G-own-id 控件自己給 id(編輯、唯讀、停用;單獨、排在沒給的前面或後面、兩個都給、換 id、重掛、前面後來才出現、第一個收掉)→ 標籤指畫面上的第一個控件,點了焦點到它、名稱都對;
 *     FieldLabel 自己寫 htmlFor 照寫的;沒給 id 的、勾選群組的標籤照舊指 Field 的 id;表格與浮層裡自己給 id 的搶不走標籤;
 *   G-cell 表格放在 Field 裡 → 格子裡的控件不拿 Field 的 id,格子後面的輸入框才是第一個(真表格的各種格子在 field-label-binding-invariant 保證(六));
 *   G-popup 從 Field 裡打開的 Popover、HoverCard → 搜尋框念提示字、開關與分段不接欄位標籤、上傳念自己的字、沒命名的下拉念欄位標籤、點欄位標籤仍到 Field 自己的輸入框;
 *   G-label-focus 第一個控件不是原生元素(下面 FIRSTS;編輯、唯讀、停用)→ 滑鼠點標籤焦點就在它上面、選單與提示都沒開、帶指標焦點記號(不畫鍵盤焦點框);停用的不動;勾選框點一下只切一次;
 *   G-label-own-click 產品給標籤的 onClick 只跑一次、焦點照交;它擋了預設 → 不交;
 *   R9-busy 忙碌鈕本身(不經 hook 的最小表單,只接 loading;hook 的重入防護與 submitDisabled 會掩蓋 Button 的 loading 路徑)用滑鼠按下 →
 *     忙碌期間焦點仍在它上面、aria-busy、原生 disabled=false;同一張表的欄位裡按 Enter(隱含送出)與再按一次都不送出(submit 事件 1 次、
 *     consumer onClick 1 次)。忙碌多久由量具放行(window.__releaseBusy),不用固定毫秒;
 *   R9-saved 存檔完成 → 焦點仍在送出鈕、aria-disabled="true"、原生 disabled=false(可聚焦的停用);
 *   R9-leave 接著 Tab → 焦點往下走、送出鈕回到原生 disabled;Shift+Tab 回不到它(離開 Tab 序);
 *   R4-saved 存檔後再改欄位按 Esc → 回到**剛存的值**,不是存檔前的舊值;
 * 送出成功的回饋(user 2026-10-01「送出成功跳提示」;兩張專案表單直接掛 story 原始碼,評分是本閘自己的 RatingForm):
 *   T-update / T-create / T-rating 送出成功後 Toaster 的 polite 朗讀區 = 該表的文案、有一則 [data-sonner-toast]、表單內沒有 role=status;
 *   T-update 另附對照:業務驗證擋下(名稱重複)時 polite 區不變、沒有 toast。
 *   T-create / T-rating / T-invite 另看送出之後表單收好了沒(同一份內容不能原樣留著再送一次):建立表單、分享名單的邀請欄 → 欄位清空;
 *   「邀請成員」對話框 → 關掉、焦點回開啟它的那一顆,再打開是空白的;評分 → 送出鈕收掉,焦點不掉到 <body>。
 *   兩張邀請的地址尾巴都多打一個空格,照樣寄得出去;邀請對話框沒填時停用,打錯 → 字在欄位下方、焦點回那一欄、沒有 Toast。
 *   評分用鍵盤送出(Tab 到送出鈕、按 Enter):焦點交給整張表單,表單不能操作,所以不畫焦點框(focus-canonical.md「問題一」;這一段掛上真的樣式量)。
 *   R-sole(2026-11-17,規格「Submit Button 狀態」第三列「需要填的欄位只有一個」;同一張評分表單,soleRequiredField
 *     `{ name: 'rating', emptyValue: 0 }`):剛掛上沒給分 →「送出評分」停用;給 3 星 → 可按(接著就是 T-rating 的送出)。
 *   T-email 步驟引導、Sheet「編輯成員詳情」、「表單驗證」的更新與建立表單:Email 沒填就送出 → 報必填;打錯 → 只有欄位下方那一則錯誤、瀏覽器自己的驗證沒有插手;地址尾巴多一個空格照樣送得出去;
 *   T-dialog / T-sheet(2026-10-07;放在浮層裡、送出成功就關的三則 story 原始碼:Dialog「表單」、Sheet「建立新專案」「編輯成員詳情」):
 *     空白送出 → 欄位報錯、浮層不關、沒有 Toast;填好送出 → 多一則該文案的 Toast、浮層關閉;再打開 → 建立表單是空白、更新表單是剛存的值
 *     (修前:沒有 Toast;建立表單再打開還留著上次打的字。Toast 以「該文案的 [data-sonner-toast] 多一則」判,不讀朗讀區 ——
 *     「專案已建立」T-create 也用,朗讀區留著上一則的字分不出來)。
 *   T-required(專案設定「一般」、任務類型設定的並排面板):標了必填的欄位空白送不出去 —— 沒改之前送出鈕停用;清空再送 → 欄位報錯、焦點在第一個錯、沒有 Toast。
 *     補好再送 → 跳 Toast(證明前面沒跳不是點空了)。兩張的按鈕放法不同(dialog.spec.md「Footer 按鈕」):一般的接在欄位下方;面板的在面板頁尾、
 *     在 `<form>` 外面,靠 form 屬性送出 → 空白那一下用按的、補好那一下在欄位裡按 Enter,兩條路都量到。
 *   T-tabs(專案設定:分頁的設定對話框,每一頁各自存):兩頁都沒有頁尾,「儲存」「還原」只在「一般」;存完跳 Toast、對話框不關;切頁不問、改到一半的字還在;
 *     還有沒存的修改按 × → 先問,取消 → 修改還在,不儲存 → 關掉、再打開是上次存的值;「成員」的表格裡換角色、按「新增成員」加一位(另一個對話框,沒選人時
 *     「新增」停用)都是做了就生效,不算沒存的修改(按 × 直接關),再打開兩件都還在。表格上方的搜尋比姓名、Email、職稱,找不到時畫空狀態、讀屏念得出來;
 *     在「找不到」的時候新增成員 → 搜尋詞清掉、新的那一列看得到。成員全部移除 → 寫「還沒有成員」,不寫找不到(沒有搜尋詞可以清)。
 *   T-panel-focus(任務類型設定的並排面板,掛上真的樣式):關掉面板(沒改過按 ×;改過按 × →「不儲存並關閉」)→ 焦點回這一列列尾的筆;刪掉這一列 → 焦點到
 *     下一列的筆。DataTable 在表頭另畫一份隱形的列尾按鈕量寬,同一顆筆有兩份;找到看不見的那一份就搬不動,焦點掉到對話框或頁面上。
 *   T-early(BL-1247):頁面一掛上就發通知、寫在 <Toaster> 前面 → 畫面有、朗讀區也補念(toast.spec.md「A11y 預設」);
 *   F-reset-*(BL-1248、BL-1250):只給預設值的九種欄位(RESET_KINDS),改過 / 切過檢視 / 換過預設值之後表單重設 → 回到現在的預設值;重設被取消就不動;
 *   F-reset-late:重設被擋住往上傳時,晚一步才到的回報也認得出是重設,同時的點擊不算(新版 Radix 等這一下跑完才放回);
 *   F-reset-shadow:表單在 shadow root 裡(平常、被擋住往上傳)→ 回到現在的預設值、只通知一次;
 *   T-format(BL-976;分享名單的邀請欄,`<form>` 裡放 `type="email"`):打錯 Email 按「邀請」→ 字在欄位下方、焦點回那一欄、沒有 Toast,
 *     瀏覽器自己的驗證沒有插手;一改錯誤就消失;改對按 Enter 寄出 → 跳 Toast、清空,離開空白的欄位不報錯(邀人不是必填)。
 *     瀏覽器的提示畫在頁面外、量不到;它插手時先對那一欄發 invalid 事件、submit 就不發了 → 數這個事件。
 *
 * ── 突變 → 該紅的列(--selftest;MUTANTS 是單一來源,這裡是人讀版)──
 * errors 以物件身分 memo(RHF 原地改 errors;2026-12-06 起在 rhfFloorEnv = RHF 範圍下緣 7.80 的 setError / clearErrors 環境裡做,同環境不動 hook 的乾淨對照必全綠)→ R2 / R2d-drag / R2d-later / R2d-submit / R2d-tab / R2d-touch / R4b-error / R5 / R6 / R7 / R8-stale(+ T-update 的業務錯誤對照、T-dialog / T-sheet 的空白送出報錯);
 * Escape 改回 resetField(本 hook 不 register → 無作用)→ R4a / R4b-value;
 * 焦點改回整頁 getElementsByName 第一個 → R2d-footer / R2d-submit / R2d-touch / R8 / R8b / R8c;
 * getInputProps 不掛歸屬標記(只剩 `<form>` 界定)→ R2d-footer / R7-locked / R8b;沒標記的元素不以 `<form>` 界定 → R8c;
 * 拿掉按壓中的延後(按著時也當場驗 = 2026-10-01 第一輪修好後的 hook)→ R2d-cancel / R2d-footer / R2d-submit / R2d-touch;
 * 按壓只認 pointer 事件、不認觸控補發的 mousedown / mouseup → R2d-touch;
 * 延後的事永遠不做 → R2d-drag / R2d-later / L-external;延後的驗證不管焦點回來了沒 → R1-refocus;
 * 原生拖曳不算按壓結束(pointercancel 只放掉 pointer、不聽 dragend = 驗證抓到的那一版)→ R2d-drag;
 * 取消只結束被取消的那一個 pointer(筆的按壓留著,來源被移出頁面時 dragend 也救不回)→ R2d-drag;
 * (上面「觸控補發 / 延後永遠不跑 / 原生拖曳 / 取消只結束一個」四個突變的目標是 lib/press-settle.ts —— 整頁按壓追蹤 2026-11-04 自 hook 搬出、與決策卡共用)
 * Escape 改回 resetField 另連帶 R4-dialog / R4-one-layer / R4-saved(對話框裡同一個回復);
 * 欄位改過不掛 Esc 層 / 浮層守門不看標記 → R4-dialog / R4-one-layer / R4-saved(都是「對話框裡改過的欄位按 Esc」);
 * DialogContent 不記開啟者 → R-return;Button loading 走原生 disabled → R9-busy;Button 握著焦點時仍轉原生 disabled → R9-saved;
 * Button 焦點離開後不回原生 disabled → R9-leave;送出成功不重設基準 → R4-saved / R9-leave / R9-saved / T-sheet;可聚焦停用不擋 click → R9-busy;
 * 兩則 story 與評分表單各拿掉 toast() → T-update / T-create / T-rating(前兩則連帶 T-email);建立表單、邀請欄送出後不清空,邀請對話框送出後不關 / 空白也可按 / 不驗格式 / 不去頭尾空白 → T-create / T-invite;四處 Email 欄改回一般文字欄 / 表單沒寫 noValidate → T-email;兩張設定表單不驗、面板頁尾的「儲存」沒指到表單 → T-required;並排面板還焦點時拿到看不見的那顆筆 → T-panel-focus;專案設定存完就關 / 有頁尾 / 沒存就關不問 / 切頁丟掉修改 / 換過的角色沒留住 / 新增的成員沒進名單 → T-tabs;邀請欄讓瀏覽器先驗 / 不驗格式 / 空白也報錯 → T-format;評分送出後鈕還在、鈕收掉但焦點沒人接 / 表單多一圈焦點框 → T-rating;hook 不看 soleRequiredField(空白也可按 = 2026-11-17 前)→ R-sole。(「Esc 不看 Radix 已用掉」在 escape-and-focus-contract 量,理由見 MUTANTS 該處註解)
 * 字數超過上限連不能編輯的框也算 → R7-locked;送出不先清上一次的錯誤 → R8-stale;NumberInput 不去空白 → N-blank、只擋 NaN → N-finite、不認千分位、不認全形 → N-grouped、空字串不算沒有值 → N-empty;LinkInput 換值不清錯誤 → L-external;離開時借「正在編輯」等焦點 → L-late;
 * Field 的 id 每個控件都給 / 唯讀的人員選擇器不去領 / 拖放區的名稱指到 Field 的 id → G-one-id;不讓下一個接手 → G-takeover;照掛載先後認第一個 → G-first;不看自帶名稱 → G-own-name;蓋掉原生標籤 → G-own-label;格子也算 Field 的控件 → G-cell;浮層裡的也算(共用的那一層 / 懸浮卡各一種)→ G-popup;
 * 沒人聽時的通知丟掉 / 朗讀區一放進來就寫字 / 舊的朗讀區晚停聽 → T-early;純顯示時停聽 / 畫完才記新預設值 / 重設被取消也放回 / 被擋住往上傳就沒人補 → F-reset-*;照收 Radix 放回的值 / 不認 form 屬性 → F-reset-*(Checkbox、Switch、RadioGroup、Slider);
 * 標籤只靠瀏覽器原生行為 / 改成替控件點一下 / 提示不認指標焦點記號 → G-label-focus;產品擋了預設照樣交焦點 → G-label-own-click;
 * 說明只認直接放的(兩段都掛預設 id,連帶 G-one-id)/ 收掉後不收回 → G-description;
 * Dialog「表單」拿掉 toast() / 打開時不 reset() → T-dialog;Sheet「編輯成員詳情」拿掉 toast() / 「建立新專案」打開時不 reset() → T-sheet。
 *
 * ── 為什麼測 hook 本身、不測 story ──
 * 這支 hook 是 DS 表單驗證方法論的可執行層(form-validation.spec.md「可執行層」),DS 內的 CreateProjectForm /
 * UpdateProjectSettingsForm 與 WM 的 16 支表單全部經由它。錯誤清不掉、Escape 沒作用這兩個根因
 * 在 story 上看得到,但 story 會隨範例改寫而變,而且要先建 storybook;這裡用 esbuild 把 hook **原始碼**連同一頁最小
 * harness 打成單一 IIFE、塞進空白頁跑 —— 測到的永遠是原始碼本身(不會因為忘了 build:lib 測到舊的),也不需要 storybook。
 * harness 刻意放兩張欄位同名的表(同 field.stories.tsx「表單驗證」那則的版面),R8 才量得到跨表單誤聚焦;再放兩區沒有 `<form>`、
 * 欄位也同名的 footer 送出區(同 WM TypeSettingsDialog 的 InformationTab + 巢狀 CreateTypeDialog),與兩張只有勾選框的表(R8c)。
 * 規則 2 × 滑鼠那幾列要數「這一下 click 有沒有落在按鈕上」:送出 / 重設 / footer 建立鈕各自計數;錯誤訊息在欄位與按鈕之間
 * (同 DS 的 FieldError 在控件下方),長出來就把按鈕往下推 —— 閘不寫死推多少,R2d-tab 量給人看、突變證明推得夠讓 click 落空。
 *
 * ── 等待一律等證據 ──
 * 每個動作之後 settleAfterInteraction(版面連續靜止);讀焦點之前 waitForFocusStable(焦點連續不動)。
 * 等不到 = 儀器失效。共用實作:lib/launch-browser.mjs。
 *
 * 用法:
 *   node scripts/gates/browser/form-validation-contract-invariant.mjs                 判定(現行原始碼)
 *   node scripts/gates/browser/form-validation-contract-invariant.mjs --selftest      對照組(每個單一根因突變各自必須剛好紅該紅的)
 *   node scripts/gates/browser/form-validation-contract-invariant.mjs --selftest --only=<突變 id>[,<id>…]   除錯用:只跑這幾個(不算 selftest 通過)
 *   node scripts/gates/browser/form-validation-contract-invariant.mjs --selftest --shard=<k>/<n>   只跑第 k 片對照組(CI matrix 平行)
 *   node scripts/gates/browser/form-validation-contract-invariant.mjs --hook=<路徑>   只換 hook 原始碼(例:修正前的版本),判定表不變
 *   node scripts/gates/browser/form-validation-contract-invariant.mjs --root=<dir>    改量另一棵原始碼(例:git archive 出來的修改前基準樹)
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  INSTRUMENT_FAIL_MARKER,
  closeBrowsersAtExit,
  launchBrowserOrSkip,
  describeUnsettled,
  settleAfterInteraction,
  waitForFocusStable,
} from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import { DEFAULT_BROWSER_LANES, lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { SELFTEST_STALE_MARKER } from '../../lib/selftest-stale-marker.mjs'
import {
  FOCUS_FRAMES,
  InstrumentError,
  REACT19_STRICT,
  REPO_ROOT,
  WAIT_CAP_MS,
  bundleDsHarness,
  compileDsCss,
  dsSourceDir,
  mountHarness,
  onlyNotRunning,
  replaceOnce,
  resolveSourceRoot,
} from '../../lib/ds-source-harness.mjs'

const ROOT = REPO_ROOT
/** 要量的整棵原始碼(`--root=`;預設本 repo) */
const SOURCE_ROOT = resolveSourceRoot()
const HOOK_FILE = 'components/Field/use-form-validation.ts'
const HOOK = resolve(dsSourceDir(SOURCE_ROOT), HOOK_FILE)
const SELFTEST = process.argv.includes('--selftest')
const HOOK_OVERRIDE = process.argv.find((a) => a.startsWith('--hook='))?.slice('--hook='.length)
/**
 * selftest 同時跑幾個突變(每條 lane 一個瀏覽器、一個分頁,同 escape-and-focus-contract / story-demo-focus:焦點、鍵盤、觸控不跨 lane 共用)。
 * 單一變體要把每一列整趟走完(約 120 秒,八成五在等版面 / 焦點靜止;4 核機器開 4 條時整機 CPU 只用 15%),所以預設開共用值的四倍。
 * 判定(非 selftest)只跑一趟,不受影響。
 * `--lanes=1` = 循序(除錯用)。
 */
/** 除錯用(同 escape-and-focus-contract 的 `--only=`):只跑指名的突變,不檢查覆蓋率,結尾明說這一趟不算 selftest 通過 */
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).split(',').filter(Boolean) ?? null
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 4)
/**
 * `--shard=<k>/<n>`(selftest):只跑 MUTANTS 裡索引 % n === k 的那一片(CI 分幾格看 ci.yml 的 matrix;寫法同 escape-and-focus-contract)。
 * 不分片時 66 個對照組在 CI 跑滿 25 分被切掉(run 51545745600)。
 * 基準(一趟完整判定)只在第 0 片跑;每一片都驗「自己的突變剛好紅它的 expectRed」。覆蓋率改成靜態驗:每一條契約列都必須在某個突變的
 * expectRed 裡,由第 0 片驗。片數與 matrix 對不對得上由 ci-workflow-scope.test.mjs 守。不給 = 一片跑全部。
 */
const SHARD = (() => {
  const raw = process.argv.find((a) => a.startsWith('--shard='))?.slice('--shard='.length)
  if (raw == null) return null
  const m = /^(\d+)\/(\d+)$/.exec(raw)
  const k = m ? Number(m[1]) : NaN
  const n = m ? Number(m[2]) : NaN
  if (!m || !(n >= 1) || !(k >= 0 && k < n)) { console.error(`✗ --shard=${raw} 寫法不對(要 <k>/<n>,0 ≤ k < n)`); process.exit(2) }
  if (!SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
  return { k, n }
})()

// ─── 單一根因突變 + 一個乾淨對照(clean: true,expectRed 空 = 必須全綠)(--selftest;`file` 相對 packages/design-system/src,省略 = hook;`harness: true` = 改本閘自己的表單)──────────
// 錨點找不到 = 原始碼改了、突變沒套上 → 儀器失效(不得讓「沒突變」看起來像「突變也綠」)。

/**
 * 閘的環境:react-hook-form 範圍下緣(DS 範圍 ^7.80.0 的 7.80.0)的 setError / clearErrors(name)(2026-12-06,BL-233 合回點)。
 *
 * 為什麼要:「errors 以 RHF errors 物件身分 memo」這個舊錯只在 RHF 原地改 errors、不換物件身分時看得到。7.80.0 是這樣
 * (dist/index.esm.mjs setError:`set(_formState.errors, name, …)` 之後直接 `_subjects.state.next({ name, errors: _formState.errors, … })`;
 * clearErrors(name):`unset(_formState.errors, …)` 之後 next)。7.93.0 兩支都在改完之後多一行 `_formState.errors = { ..._formState.errors }`
 * (本 repo node_modules/react-hook-form/dist/index.esm.mjs clearErrors :3268、setError :3296)—— 每次都換新物件,舊錯看不到,
 * 突變 errors-identity-memo 在新鎖檔上一列都不紅(CI 47655181678 virtual cursor + form validation (a))。
 * DS 的範圍下緣 7.80.0 的消費端仍拿到原地改的版本,所以 hook「每次 render 從內容重建」不是多餘的(M37:不拿「這次裝到的版本」代替「消費端會拿到的版本」)。
 *
 * 做法:hook 檔裡 `useForm` 之後,把這個 form 的 setError / clearErrors(帶名字)換成 7.80.0 那兩支的逐行照抄(用 RHF 公開的 get / set,
 * 內部狀態走 control 的 _formState / _subjects / _fields)。DS 的 hook 只呼叫 setError / clearErrors(name) / reset / setValue / getValues /
 * getFieldState / watch;七支裡只有這兩支在 7.80 → 7.93 之間改了 errors 物件身分(reset 不保留錯誤時兩版都換成 {}、保留時兩版都不換;
 * 7.93 其餘換身分的地方 —— trigger / handleSubmit / resetField / unregister / resolver 那幾條 —— hook 都不走)。
 * clearErrors() 不帶名字照新版原樣(hook 不這樣叫)。7.93 setError / clearErrors 另有的 cancelDelayedErrorTree / clearCustomValidity
 * 只管 delayError 與原生驗證,hook 都沒開。
 * 同一個環境、hook 不動的乾淨對照 = MUTANTS 的 errors-rhf-floor-clean(必須全綠)。
 */
function rhfFloorEnv(src) {
  const withImport = replaceOnce(src, /import \{ useForm \} from 'react-hook-form'\n/,
    "import { useForm, get as __rhfGet, set as __rhfSet } from 'react-hook-form'\n")
  return replaceOnce(withImport, /\n  const owner = React\.useId\(\)\n/, `
  // ── 閘的環境(form-validation-contract-invariant.mjs rhfFloorEnv):react-hook-form 7.80.0 的 setError / clearErrors(name)──
  {
    const __c = form.control as any
    const __f = form as any
    if (!__c.__rhfFloorEnv) {
      __c.__rhfFloorEnv = true
      const __unset = (object: any, path: string): void => {
        const paths = String(path).split('.')
        const child = paths.length === 1 ? object : __rhfGet(object, paths.slice(0, -1).join('.'))
        if (child) delete child[paths[paths.length - 1]]
        if (paths.length > 1 && child && typeof child === 'object' && Object.keys(child).length === 0) __unset(object, paths.slice(0, -1).join('.'))
      }
      __f.setError = (name: any, error: any, options: any) => {
        const ref = (__rhfGet(__c._fields, name, { _f: {} })._f || {}).ref
        const currentError = __rhfGet(__c._formState.errors, name) || {}
        const { ref: _currentRef, message: _message, type: _type, ...restOfErrorTree } = currentError
        __rhfSet(__c._formState.errors, name, { ...restOfErrorTree, ...error, ref })
        __c._subjects.state.next({ name, errors: __c._formState.errors, isValid: false })
        options && options.shouldFocus && ref && ref.focus && ref.focus()
      }
      const __clearAll = __f.clearErrors
      __f.clearErrors = (name?: any) => {
        if (name === undefined) return __clearAll()
        const names: string[] = Array.isArray(name) ? name : [name]
        names.forEach((inputName) => __unset(__c._formState.errors, inputName))
        names.forEach((inputName) => { __c._subjects.state.next({ name: inputName, errors: __c._formState.errors }) })
      }
    }
  }
  const owner = React.useId()
`)
}

/** 只給預設值就能用的表單欄位(F-reset-*);改這裡要同步改 harness 的 RESET_KINDS */
const RESET_KINDS = ['Input', 'Textarea', 'Checkbox', 'Switch', 'RadioGroup', 'Slider', 'Select', 'Rating', 'SegmentedControl']
const RADIX_RESET_KINDS = ['Checkbox', 'Switch', 'RadioGroup', 'Slider']
/** 裝著的 Radix 有哪幾種在重設被擋住往上傳時也會放回、而且晚一步(2026-12-27 起,`addFormResetListener`);更早的版本擋住了就不放回。認不出的新寫法會被弄壞對照報成「多紅」 */
const RADIX_LATE_KINDS = RADIX_RESET_KINDS.filter((kind) =>
  readFileSync(resolve(SOURCE_ROOT, 'node_modules/@radix-ui', `react-${kind === 'RadioGroup' ? 'radio-group' : kind.toLowerCase()}`, 'dist/index.mjs'), 'utf8').includes('addFormResetListener'))
const RESET_FILE = 'hooks/use-form-reset.ts'

const MUTANTS = [
  {
    id: 'form-reset-deaf-in-view',
    what: '純顯示時沒有表單元素就停聽(BL-1248 修正前)—— 檢視時重設、切回編輯的同一次更新裡重設,都沒人在聽',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: ['Input', 'Textarea', 'Checkbox', 'Switch', 'Slider', 'Select', 'SegmentedControl'].map((kind) => `F-reset-${kind}`), // RadioGroup、Rating 純顯示時外框還在
    apply: (src) => replaceOnce(src, /if \(!form\) return/, "if (!form || !element || element.matches('[data-field-mode]')) return"), // Input、Textarea 純顯示時只剩外框,也算沒有表單元素
  },
  {
    id: 'form-reset-old-default',
    what: '畫面畫完才記下新的預設值(BL-1248 修正前)—— 換預設值的同一次更新裡重設,回到舊的',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: RESET_KINDS.map((kind) => `F-reset-${kind}`),
    apply: (src) => replaceOnce(src, /const latest = useLatest\(onReset\)\n/, 'const latest = React.useRef(onReset)\n  React.useEffect(() => { latest.current = onReset })\n'),
  },
  {
    id: 'form-reset-cancel-ignored',
    what: '不管 reset 有沒有被取消都放回預設值',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: [...RESET_KINDS.map((kind) => `F-reset-${kind}`), 'F-reset-late'],
    apply: (src) => replaceOnce(src, /if \(!event\.defaultPrevented\) /, ''),
  },
  {
    id: 'form-reset-stopped-lost',
    what: 'reset 被 stopPropagation 擋住往上傳時沒人補',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: [...RESET_KINDS.map((kind) => `F-reset-${kind}`), 'F-reset-late', 'F-reset-shadow'],
    apply: (src) => replaceOnce(src, /form\.addEventListener\('reset', putBackLater, true\)/, 'void 0'),
  },
  {
    id: 'form-reset-form-id-ignored',
    what: '不認使用端用 `form` 屬性指定的表單',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: RADIX_RESET_KINDS.map((kind) => `F-reset-${kind}`),
    apply: (src) => replaceOnce(src, /formId \? /, 'false ? '),
  },
  {
    id: 'form-reset-radix-counts',
    what: 'reset 期間照收 Radix 回報的值(掛上當時的,不是現在的預設)',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: RADIX_RESET_KINDS.map((kind) => `F-reset-${kind}`),
    apply: (src) => replaceOnce(src, /window\.event\.type === 'reset'/, 'false'),
  },
  {
    id: 'form-reset-shadow-target',
    what: '晚一步才比 target(shadow root 裡的事件跑完就清掉了)—— 被擋住往上傳時沒人放回',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: ['F-reset-shadow'],
    apply: (src) => replaceOnce(src, /if \(ours\) settle\(event\)/, 'if (event.target === form) settle(event)'),
  },
  {
    id: 'form-reset-shadow-event',
    what: '重設的那一下只看 window.event(shadow root 裡讀不到)—— 照收 Radix 放回的,通知兩次',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: ['F-reset-shadow'],
    apply: (src) => replaceOnce(src, /\n {6}late = true \/\/[^\n]*/, ''),
  },
  {
    id: 'form-reset-late-missed',
    what: 'reset 被擋住往上傳時,晚一步才到的回報照收(0.1.0-beta.168 前;新版 Radix 會通知使用端兩次)',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: ['F-reset-late', 'F-reset-shadow', ...RADIX_LATE_KINDS.map((kind) => `F-reset-${kind}`)], // shadow root 裡讀不到 window.event,也靠它;Radix 自己就會晚到的那幾種,欄位本身那一列也會紅
    apply: (src) => replaceOnce(src, /window\.event\.type === 'reset' : late\)/, "window.event.type === 'reset' : false)"),
  },
  {
    id: 'form-reset-late-eats-clicks',
    what: '晚一步那段時間連使用者的操作也不收',
    file: RESET_FILE,
    resetOnly: true,
    expectRed: ['F-reset-late'],
    apply: (src) => replaceOnce(src, /window\.event \? window\.event\.type === 'reset' : late/, "window.event?.type === 'reset' || late"),
  },
  {
    id: 'toast-early-dropped',
    what: '還沒有朗讀區在聽時發的通知直接丟掉(BL-1247 修正前)',
    file: 'components/Toast/toast.tsx',
    expectRed: ['T-early'],
    apply: (src) => replaceOnce(src, /heldToastAnnouncements\.push\(announcement\)/, 'void 0'),
  },
  {
    id: 'toast-region-born-with-text',
    what: '朗讀區一放進頁面就寫字(Safari 不念)',
    file: 'components/Toast/toast.tsx',
    expectRed: ['T-early'],
    apply: (src) => replaceOnce(src, /\}, LIVE_REGION_READY_MS\)/, '}, 0)'),
  },
  {
    id: 'toast-old-region-swallows',
    what: '換頁時舊的朗讀區晚一步才停聽,新頁一掛上發的通知被它吃掉',
    file: 'components/Toast/toast.tsx',
    expectRed: ['T-early'],
    apply: (src) => replaceOnce(src, /useLayoutEffect\(\(\) => \{\n    let unsubscribe/, 'React.useEffect(() => {\n    let unsubscribe'),
  },
  {
    id: 'errors-identity-memo', file: HOOK_FILE,
    what: 'errors 以 RHF errors 物件身分 memo(修正前 :147-154;在 RHF 範圍下緣 7.80 的 setError / clearErrors 環境裡 —— 新版每次換身分看不到這個錯,見 rhfFloorEnv)',
    // T-update 的業務錯誤對照(名稱重複 → FieldError)、T-dialog / T-email / T-sheet / T-required 的空白送出報錯同樣讀 errors,同一個根因連帶紅
    expectRed: ['R2', 'R2d-drag', 'R2d-later', 'R2d-submit', 'R2d-tab', 'R2d-touch', 'R4b-error', 'R5', 'R6', 'R7', 'R8-stale', 'T-dialog', 'T-email', 'T-format', 'T-invite', 'T-required', 'T-sheet', 'T-update'],
    apply: (src) => replaceOnce(rhfFloorEnv(src),
      /  const errors: Partial<Record<keyof T, string>> = \{\}\n  for \(const key of Object\.keys\(rhfErrors\)\) \{\n([\s\S]*?)\n  \}\n/,
      '  const errors = React.useMemo(() => {\n    const out: Partial<Record<keyof T, string>> = {}\n'
      + '    for (const key of Object.keys(rhfErrors)) {\n'
      + '      const msg = (rhfErrors as Record<string, { message?: string } | undefined>)[key]?.message\n'
      + '      if (msg) out[key as keyof T] = msg\n    }\n    return out\n  }, [rhfErrors])\n'),
  },
  {
    id: 'errors-rhf-floor-clean', file: HOOK_FILE,
    what: '乾淨對照:RHF 範圍下緣 7.80 的 setError / clearErrors 環境、hook 不動 → 必須全綠(證明上一個突變紅是因為 memo,不是環境本身)',
    clean: true,
    expectRed: [],
    apply: rhfFloorEnv,
  },
  {
    id: 'escape-reset-field', file: HOOK_FILE,
    what: 'Escape 改回 form.resetField(修正前 :188)',
    // 對話框裡那三列走同一個回復(R4-dialog / R4-one-layer 的第二下 / 存檔後的 R4-saved),同一個根因一起紅
    expectRed: ['R4-dialog', 'R4-one-layer', 'R4-saved', 'R4a', 'R4b-value'],
    apply: (src) => replaceOnce(src,
      /form\.setValue\(path, original as PathValue<T, Path<T>>, \{ shouldDirty: true \}\)/,
      'form.resetField(path)'),
  },
  {
    id: 'focus-document-wide', file: HOOK_FILE,
    what: '規則 8 改回整頁 getElementsByName 第一個(修正前 :120)',
    expectRed: ['R2d-footer', 'R2d-submit', 'R2d-touch', 'R8', 'R8b', 'R8c'],
    apply: (src) => replaceOnce(src,
      /\.map\(\(name\) => pick\(Array\.from\(document\.getElementsByName\(name\)\)\)\)/,
      '.map((name) => document.getElementsByName(name)[0] as HTMLElement | undefined)'),
  },
  {
    id: 'no-owner-marker', file: HOOK_FILE,
    what: 'getInputProps 不掛歸屬標記,只剩被送出的 <form> 界定(2026-10-01 第一版修法)',
    // R7-locked:字數超過上限的框也靠這個標記認是哪張表單的;認不出來,解鎖後只剩負責人那一欄報錯
    expectRed: ['R2d-footer', 'R7-locked', 'R8b'],
    apply: (src) => replaceOnce(src, /\n +\[OWNER_ATTR\]: owner,\n/, '\n'),
  },
  {
    id: 'no-form-scope', file: HOOK_FILE,
    what: '沒標記的元素不以被送出的 <form> 界定(scope 恆為 null)',
    expectRed: ['R8c'],
    apply: (src) => replaceOnce(src,
      /const scope = typeof target\?\.closest === 'function' \? target\.closest\('form'\) : null/,
      'const scope = null as HTMLFormElement | null'),
  },
  {
    id: 'no-blur-deferral', file: HOOK_FILE,
    what: '拿掉按壓中的延後:指標按著時離開也當場驗(2026-10-01 第一輪修好後的 hook,待辦總帳 N67)',
    expectRed: ['R2d-cancel', 'R2d-footer', 'R2d-submit', 'R2d-touch', 'T-email', 'T-format', 'T-invite', 'T-required'],
    apply: (src) => replaceOnce(src,
      /if \(isPointerPressed\(\)\) deferBlurValidation\(name, event\)/,
      'if (false) deferBlurValidation(name, event)'),
  },
  {
    id: 'no-touch-compat-press',
    file: 'lib/press-settle.ts',
    what: '按壓只認 pointer 事件:觸控點一下補發的 mousedown / mouseup 不算按壓',
    expectRed: ['R2d-touch'],
    apply: (src) => replaceOnce(src, /\n  \['mousedown', onMouseDown\],\n  \['mouseup', onMouseUp\],\n/, '\n'),
  },
  {
    id: 'drop-deferred',
    file: 'lib/press-settle.ts',
    what: '延後的事永遠不做(按壓結束後沒有補驗;LinkInput 按別處離開,錯誤也等不到顯示)',
    expectRed: ['L-external', 'R2d-drag', 'R2d-later'],
    apply: (src) => replaceOnce(src,
      /setTimeout\(\(\) => \{ for \(const run of due\) run\(\) \}, 0\)/,
      'void due'),
  },
  {
    id: 'no-refocus-skip', file: HOOK_FILE,
    what: '延後的驗證不管焦點是否已回到那一格',
    expectRed: ['R1-refocus'],
    apply: (src) => replaceOnce(src,
      /if \(!refocused\) validateField\(name\)/,
      'validateField(name)'),
  },
  {
    id: 'no-drag-press-end',
    file: 'lib/press-settle.ts',
    what: '原生拖曳不算按壓結束:pointercancel 只放掉 pointer、不聽 dragend(2026-10-01 延後的第一版,驗證抓到)',
    expectRed: ['R2d-drag'],
    apply: (src) => replaceOnce(
      replaceOnce(src, /\['pointercancel', onPointerCancel\]/, "['pointercancel', onPointerEnd]"),
      /\n +\['dragend', onPressAbandoned\],\n/, '\n'),
  },
  {
    id: 'cancel-own-pointer-only',
    file: 'lib/press-settle.ts',
    what: '非觸控的取消只結束被取消的那一個 pointer(按下 pen#2、取消 mouse#1 → 筆的按壓留著)',
    expectRed: ['R2d-drag'],
    apply: (src) => replaceOnce(src,
      /for \(const \[id, type\] of pressedPointers\) if \(type !== 'touch'\) pressedPointers\.delete\(id\)/,
      'pressedPointers.delete(p.pointerId)'),
  },
  // ── 2026-10-01 下午(對話框裡的表單 / 送出鈕焦點 / Toast)──
  {
    id: 'escape-no-layer-marker', file: HOOK_FILE,
    what: 'getInputProps 在欄位改過時不掛 data-escape-layer(浮層守門看不到 → Esc 直接關對話框)',
    // R4-one-layer 的第二下(回復)、存檔後的 R4-saved 也是「對話框裡改過的欄位按 Esc」,一起紅
    expectRed: ['R4-dialog', 'R4-one-layer', 'R4-saved'],
    apply: (src) => replaceOnce(src, /\n        \.\.\.escapeLayerProps\(!sameValue\(value, original\)\),\n/, '\n'),
  },
  {
    id: 'overlay-gate-ignores-layer',
    what: '浮層守門不看控件的 Esc 層宣告(修前的 withImeSafeEscape 只管組字)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['R4-dialog', 'R4-one-layer', 'R4-saved'],
    apply: (src) => replaceOnce(src, /if \(layer && content && content\.contains\(layer\)\) \{/, 'if (false) {'),
  },
  // 「Esc 不看這一下是否已被 Radix 用掉」的突變不在這裡:本 harness 的 R4-one-layer 用可打字的 DatePicker,它的輸入框自己先問
  // isEscapeForControl、Radix 用掉的那一下根本不會轉給表單 —— hook 那一道在這裡量不到(單一突變弄不紅任何一列 = 零證據)。
  // 它在 escape-and-focus-contract 的 E-combobox-popup(欄位內搜尋的 Combobox:清單開著時焦點仍在欄位、這一下會冒泡到表單)量。
  {
    id: 'no-triggerless-return',
    what: 'DialogContent 預設不還焦點給開啟者(Radix 只還給 DialogTrigger,受控開啟掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['R-return'],
    apply: (src) => replaceOnce(src, /returnFocusToOpener\(event, opener, canTakeFocus\(trigger\) \? \{\} : options\)/, 'void opener'),
  },
  {
    id: 'button-loading-native-disabled',
    what: 'Button 忙碌時仍走原生 disabled(焦點被瀏覽器丟到 body;MUI 派)—— 判定 2026-12-01 起住共用的 lib/focusable-disabled.ts',
    file: 'lib/focusable-disabled.ts',
    expectRed: ['R9-busy'],
    apply: (src) => replaceOnce(src, /enabled && \(busy \|\| \(props\.disabled && holdsFocus\(at\.current\)\)\)/, 'enabled && (props.disabled && holdsFocus(at.current))'),
  },
  {
    id: 'button-no-focus-hold',
    what: 'Button 握著焦點時被停用仍轉原生 disabled(存檔後焦點掉到 body)—— 判定住共用的 lib/focusable-disabled.ts',
    file: 'lib/focusable-disabled.ts',
    expectRed: ['R9-saved'],
    apply: (src) => replaceOnce(src, /enabled && \(busy \|\| \(props\.disabled && holdsFocus\(at\.current\)\)\)/, 'enabled && busy'),
  },
  {
    id: 'button-focus-hold-never-released',
    what: 'Button 焦點離開後不回原生 disabled(一直是可聚焦的停用 → 停用鈕永遠留在 Tab 序裡)—— 離開時重看一次住共用的 lib/focusable-disabled.ts',
    file: 'lib/focusable-disabled.ts',
    expectRed: ['R9-leave'],
    apply: (src) => replaceOnce(src, /look\(\); props\.onBlur/, 'props.onBlur'),
  },
  {
    id: 'sole-required-field-ignored', file: HOOK_FILE,
    what: 'hook 不看 soleRequiredField(需要填的欄位只有一個卻空白也可按 = 2026-11-17 前「新建一律可按」)',
    // 「沒填時停用」三處都靠它:評分、邀請成員對話框、專案設定的「新增成員」(T-tabs「沒選人時停用」)
    expectRed: ['R-sole', 'T-invite', 'T-tabs'],
    apply: (src) => replaceOnce(src, /\(intent === 'update' \? !isDirty : false\) \|\| soleEmpty \|\| isSubmitting/, "(intent === 'update' ? !isDirty : false) || isSubmitting"),
  },
  {
    id: 'submit-keeps-stale-errors', file: HOOK_FILE,
    what: '送出時不先清掉上一次的錯誤(業務錯誤掛在沒有 validate 的欄位,改好另一欄再送出成功仍留著;2026-12-22 前)',
    expectRed: ['R8-stale'],
    apply: (src) => replaceOnce(src, /\n      if \(stale\.length > 0\) form\.clearErrors\(stale\)\n/, '\n'),
  },
  {
    id: 'over-limit-counts-locked',
    what: '字數超過上限時,停用 / 唯讀的框也算錯(使用者改不了,卻擋住送出)',
    file: 'components/Field/field-count.tsx',
    expectRed: ['R7-locked'],
    apply: (src) => replaceOnce(src, /const over = editable \? overLimitBy\(count, max\) : 0/, 'const over = overLimitBy(count, max)'),
  },
  {
    id: 'number-input-no-trim',
    what: 'NumberInput 不去掉空白(Number(" ") = 0,全選按空白把值改成 0;2026-12-22 前)',
    file: 'components/NumberInput/number-input.tsx',
    expectRed: ['N-blank'],
    apply: (src) => replaceOnce(src, /const raw = (.*)\.trim\(\)/, 'const raw = $1'),
  },
  {
    id: 'number-input-nan-only',
    what: 'NumberInput 只擋 NaN(Infinity / 1e999 交出無限大;2026-12-22 前)',
    file: 'components/NumberInput/number-input.tsx',
    expectRed: ['N-finite'],
    apply: (src) => replaceOnce(src, /if \(Number\.isFinite\(parsed\)\)/, 'if (!Number.isNaN(parsed))'),
  },
  {
    id: 'number-input-no-groups',
    what: 'NumberInput 不認千分位(逐字打 1,234 離開存成 1;2026-12-27 前)',
    file: 'components/NumberInput/number-input.tsx',
    expectRed: ['N-grouped'],
    apply: (src) => replaceOnce(src, /if \(Number\.isNaN\(parsed\)\) parsed = [^\n]*/, ''),
  },
  {
    id: 'number-input-half-width-only',
    what: 'NumberInput 不認全形(打「１２３」離開整個清空;2026-12-28 前)',
    file: 'components/NumberInput/number-input.tsx',
    expectRed: ['N-grouped'],
    apply: (src) => replaceOnce(src, /toHalfWidth\(e\.target\.value\)/, 'e.target.value'),
  },
  {
    id: 'number-input-blank-string',
    what: 'NumberInput 的空字串不算沒有值(只剩「$」「%」;2026-12-27 前)',
    file: 'components/NumberInput/number-input.tsx',
    expectRed: ['N-empty'],
    apply: (src) => replaceOnce(src, /=> value == null \|\| value === ''/, '=> value == null'),
  },
  {
    id: 'link-input-external-keeps-error',
    what: 'LinkInput 收到新的 value 時只換字、不清錯誤,也不退出沒人在改的編輯(2026-12-22 前)',
    file: 'components/LinkInput/use-link-draft-sync.ts',
    expectRed: ['L-external'],
    apply: (src) => replaceOnce(src, /    if \(isEditable && editing && !\(changed && localError && !focused\)\) return\n[^\n]*\n[^\n]*\n    setLocalValue\(value \?\? ''\)\n    setLocalError\(false\)\n    setEditing\(false\)\n    setTyping\(false\)\n/, "    if (!editing) { baseRef.current = { text: value ?? '', held: false }; setLocalValue(value ?? '') }\n"), // 「上次換進框裡的字」照記:沒改就不送靠它(BL-1392),一起拿掉的話同一個網址打第二次不會送,連 L-late 也壞
  },
  {
    id: 'link-input-leave-borrows-editing',
    what: 'LinkInput 離開時借「正在編輯」等焦點落定:空欄關掉那一下把框換回目前的值,產品還沒換值時打的字不見',
    file: 'components/LinkInput/link-input.tsx',
    expectRed: ['L-late'],
    apply: (src) => replaceOnce(replaceOnce(src, /setEditing\(false\)\n\s+if \(trimmed\) setLeaving\(!!next\)/, 'setEditing(!!next)'), /afterFocusLands\(next, \(\) => setLeaving\(false\)\)/, 'afterFocusLands(next, () => setEditing(false))'),
  },
  {
    id: 'field-id-for-every-control',
    what: 'Field 的 id 每個控件都給(2026-12-22 前:同一格第二個輸入框沒有名字、上傳按鈕念成前面輸入框的)',
    file: 'components/Field/field.tsx',
    // G-popup:浮層裡的控件跟外面的輸入框排同一個隊;每個都給,Field 的 id 就也掛到浮層裡那幾個上(名稱照舊都對,紅的是「id 留在自己的輸入框」那一半)
    expectRed: ['G-one-id', 'G-first', 'G-popup'],
    apply: (src) => replaceOnce(src, /setTaken\(controlIdQueue\.current\[0\] !== claim\)/, 'setTaken(false)'),
  },
  {
    id: 'people-picker-idle-takes-field-id',
    what: '唯讀 / 停用的人員選擇器直接寫 Field 的 id、不去領(同一格的輸入框跟它同 id、沒有名字)',
    file: 'components/PeoplePicker/people-picker.tsx',
    expectRed: ['G-one-id'],
    // 第二個參數 = 這個控件要不要去領;給 false 就直接拿到 Field 的 id,名稱照舊接得到
    apply: (src) => replaceOnce(src, /(useFieldControlIdentity\(\{ id: rest\.id, [^\n]*\}, )resolvedMode === 'readonly' \|\| resolvedMode === 'disabled'\)/, '$1false)'),
  },
  {
    id: 'dropzone-named-by-field-id',
    what: '拖放區的名稱指到 Field 的 id、不是自己的(同一格前面有輸入框時念不到拖放區裡的字)',
    file: 'components/FileUpload/file-upload.tsx',
    expectRed: ['G-one-id'],
    apply: (src) => replaceOnce(src, /isButton \? ownTextId : triggerId\}/, 'isButton ? ownTextId : fieldCtx.id}'),
  },
  {
    id: 'field-id-no-takeover',
    what: '拿著 Field id 的控件卸載後不交給下一個(標籤指到不存在的元素)',
    file: 'components/Field/field.tsx',
    expectRed: ['G-takeover'],
    apply: (src) => replaceOnce(src, /controlIdQueue\.current\[0\]\?\.setTaken\(false\)/, ''),
  },
  {
    id: 'field-id-by-mount-order',
    what: '照掛載先後認第一個控件(2026-12-24 前:前面的控件後來才出現,點標籤跳到第二個)',
    file: 'components/Field/field.tsx',
    expectRed: ['G-first'],
    apply: (src) => replaceOnce(src, /if \(!others\.length\) return/, 'if (others.length + 1) return'),
  },
  {
    id: 'field-own-id-unseen',
    what: '控件自己給的 id 不告訴標籤(修前:標籤指不到,點了沒有焦點)',
    file: 'components/Field/field.tsx',
    ownIdOnly: true,
    expectRed: ['G-own-id'],
    apply: (src) => replaceOnce(src, /ctx\?\.ownControlId \?\? ctx\?\.id/, 'ctx?.id'),
  },
  {
    id: 'field-own-id-always',
    what: '有人自己給 id 就指它,不比誰在前面',
    file: 'components/Field/field.tsx',
    ownIdOnly: true,
    expectRed: ['G-own-id'],
    apply: (src) => replaceOnce(src, /if \(el && !\(target && [^\n]*?FOLLOWING\)\)/, 'if (el)'),
  },
  {
    id: 'field-own-id-inner-layer',
    what: '表格與浮層裡自己給 id 的也來登記(標籤被搶走)',
    file: 'components/Field/field-context.ts',
    ownIdOnly: true,
    expectRed: ['G-own-id'],
    apply: (src) => replaceOnce(src, /claims && !layer && own\.id !== ctx\?\.id/, 'claims && own.id !== ctx?.id'),
  },
  {
    id: 'field-own-id-group-option',
    what: '勾選群組裡元件自己產的 id 當成使用端給的(點欄位標籤勾到第一項)',
    file: 'components/Checkbox/checkbox.tsx',
    ownIdOnly: true,
    expectRed: ['G-own-id'],
    apply: (src) => replaceOnce(src, / && !insideGroup\)\n/, ')\n'),
  },
  {
    id: 'field-own-id-second-nameless',
    what: '標籤改指自己給 id 的那一個之後,拿著 Field 的 id 的第二個沒有名稱',
    file: 'components/Field/field-context.ts',
    ownIdOnly: true,
    expectRed: ['G-own-id'],
    apply: (src) => replaceOnce(src, /id === field\.id && !field\.ownControlId/, 'id === field.id'),
  },
  {
    id: 'field-id-inner-swap',
    what: '控件在自己的小元件裡換位置、Field 沒重繪時不重新比誰在前面(點標籤仍到第二個)',
    file: 'components/Field/field-context.ts',
    expectRed: ['G-first', 'G-own-id'], // 自己給 id 的那幾個換位置也靠它
    apply: (src) => replaceOnce(src, /settle\?\.\(\)\)/, 'settle?.(), [settle])'),
  },
  {
    id: 'field-id-takeover-by-mount-order',
    what: '第一個收掉後直接給掛載順序的下一個,不比誰在前面',
    file: 'components/Field/field.tsx',
    expectRed: ['G-first'],
    apply: (src) => replaceOnce(src, /setTaken\(false\)\n        settleControlId\(\)/, 'setTaken(false)'),
  },
  {
    id: 'field-description-only-direct',
    what: '說明只認直接放在 Field 底下的(包在自己的小元件或 div 裡,控件就念不到)',
    file: 'components/Field/field-context.ts',
    // 兩段都沒登記就都掛預設 id:整頁也多出重複的 id
    expectRed: ['G-description', 'G-one-id'],
    apply: (src) => replaceOnce(src, /register\?\.\(\{ key, own, el: ref\.current \}\)/, 'undefined'),
  },
  {
    id: 'field-description-not-released',
    what: '包起來的說明收掉後 Field 還記著(控件指到不存在的 id)',
    file: 'components/Field/field.tsx',
    expectRed: ['G-description'],
    apply: (src) => replaceOnce(src, /list\.filter\(\(registered\) => registered !== description\)/, 'list'),
  },
  {
    id: 'field-label-beats-native-label',
    what: '欄位標籤蓋掉控件自己的原生標籤(「分機號碼」念成「聯絡方式」)',
    file: 'components/Field/field-context.ts',
    expectRed: ['G-own-label'],
    apply: (src) => replaceOnce(src, /setOwnLabel\(!!labels/, 'setOwnLabel(false && !!labels'),
  },
  {
    id: 'create-form-blank-email-says-format',
    what: '建立表單的 Email 沒填就送出,報的是格式不正確而不是必填',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-create', 'T-email'],
    apply: (src) => replaceOnce(src, /(function CreateProjectForm[\s\S]*?)!String\(v\)\.trim\(\) \? 'Email 必填' : /, '$1'),
  },
  {
    id: 'field-label-beats-own-name',
    what: '欄位標籤蓋掉控件自帶的 aria-label(2026-12-22 前的 DatePicker / TimePicker)',
    file: 'components/Field/field-context.ts',
    expectRed: ['G-own-name'],
    apply: (src) => replaceOnce(src, /own\.ariaLabelledBy \?\? \(own\.ariaLabel \? undefined : ctx\?\.labelId\)/, 'own.ariaLabelledBy ?? ctx?.labelId'),
  },
  {
    id: 'field-owns-table-cells',
    what: '表格放在 Field 裡時,格子裡的控件也當成這個 Field 的控件',
    file: 'components/Field/field-context.ts',
    expectRed: ['G-cell'],
    apply: (src) => replaceOnce(src, /layer\?\.table \? null : ctx/, 'ctx'),
  },
  {
    id: 'field-owns-popup-controls',
    what: '從 Field 裡打開的浮層,裡面的控件也當成這個 Field 的控件(搜尋框念成欄位標籤)',
    file: 'components/Field/field-context.ts',
    expectRed: ['G-popup'],
    apply: (src) => replaceOnce(src, /React\.createElement\(FieldInnerLayerProvider, null, inside\)/, 'inside'),
  },
  {
    id: 'field-owns-hover-card-controls',
    what: '懸浮卡(不走浮層共用的那一層)少掛記號',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['G-popup'],
    apply: (src) => replaceOnce(src, /<FieldInnerLayerProvider>(<FieldSurfaceSizeProvider[^\n]+<\/FieldSurfaceSizeProvider>)<\/FieldInnerLayerProvider>/, '$1'),
  },
  {
    id: 'label-native-focus-only',
    what: '點標籤只靠瀏覽器原生行為(2026-12-23 前:觸發欄位是 div,點了焦點留在 body)',
    file: 'components/Field/field.tsx',
    expectRed: ['G-label-focus', 'G-label-own-click', 'G-own-id'],
    apply: (src) => replaceOnce(src, /if \(!isViewMode && !disabled && !e\.defaultPrevented\) focusLabelledControl\(e\.currentTarget, e\.target\)/, 'void focusLabelledControl'),
  },
  {
    id: 'label-click-activates',
    what: '點標籤改成替控件點一下(選單跟著打開)',
    file: 'components/Field/field.tsx',
    expectRed: ['G-label-focus', 'G-label-own-click', 'G-own-id'],
    apply: (src) => replaceOnce(src, /(if \(!control \|\| control\.getAttribute\('aria-disabled'\) === 'true') \|\| focusFromPointer\(control\)\) return/, '$1) return\n  if (focusFromPointer(control)) return control.click()'),
  },
  {
    id: 'tooltip-opens-on-pointer-focus',
    what: '提示不認指標焦點記號(點有網址的 LinkInput 標籤,鉛筆的提示跟著跳出來)',
    file: 'lib/radix-open-guard.ts',
    expectRed: ['G-label-focus'],
    apply: (src) => replaceOnce(src, /el\.matches\(':focus-visible:not\(\[data-pointer-focus\]\)'\)/, "el.matches(':focus-visible')"),
  },
  {
    id: 'label-ignores-prevent-default',
    what: '產品的 onClick 擋了預設,標籤照樣把焦點交出去',
    file: 'components/Field/field.tsx',
    expectRed: ['G-label-own-click'],
    apply: (src) => replaceOnce(src, / && !e\.defaultPrevented\) focusLabelledControl/, ') focusLabelledControl'),
  },
  {
    id: 'no-rebaseline', file: HOOK_FILE,
    what: '更新表單送出成功後不重設比對基準(存檔後仍 dirty、Esc 回到存檔前的舊值)',
    // 存檔後仍 dirty → 送出鈕一直可按:R9-saved(不是可聚焦的停用)、R9-leave(Tab 之後也不是原生停用)一起紅;
    // Sheet「編輯成員詳情」再打開時 reset() 回到存檔前的舊值(T-sheet)也是同一個根因
    expectRed: ['R4-saved', 'R9-leave', 'R9-saved', 'T-sheet', 'T-tabs'],
    apply: (src) => replaceOnce(src, /\n        if \(intent === 'update'\) rebaseline\(current\)\n/, '\n'),
  },
  {
    id: 'button-click-not-blocked',
    what: '可聚焦的停用不擋 click(忙碌中欄位裡按 Enter = 隱含送出、再按一次 → 表單照樣送出)',
    file: 'lib/focusable-disabled.ts',
    expectRed: ['R9-busy'],
    // 擋觸發住共用的 `blockedProps`(可聚焦的停用、停用但說明原因都用它);
    // 拿掉它 = 可聚焦的停用不再擋 click(說明原因那一半不在本閘的列裡,由 disabled-reason-invariant 量)
    apply: (src) => replaceOnce(src, /, onClick: blockActivation, onDoubleClick: blockActivation/, ''),
  },
  {
    id: 'toast-update-removed',
    what: '更新表單送出成功不跳 Toast',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-email', 'T-update'],
    apply: (src) => replaceOnce(src, /toast\(\{ variant: 'success', title: '專案設定已儲存' \}\)/, 'void 0'),
  },
  {
    id: 'toast-create-removed',
    what: '建立表單送出成功不跳 Toast',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-create', 'T-email'],
    apply: (src) => replaceOnce(src, /toast\(\{ variant: 'success', title: '專案已建立' \}\)/, 'void 0'),
  },
  {
    id: 'toast-rating-removed',
    what: '評分送出成功不跳 Toast',
    harness: true,
    expectRed: ['T-rating'],
    apply: (src) => replaceOnce(src, /toast\(\{ variant: 'success', title: '評分已送出' \}\)/, 'void 0'),
  },
  // ── 送出成功後表單原樣留著、同一份還能再送(BL-976)──
  {
    id: 'create-kept-after-submit',
    what: '建立表單送出成功後不清空',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-create'],
    apply: (src) => replaceOnce(src, /\n {6}form\.reset\(\)[^\n]*/, ''),
  },
  {
    id: 'rating-submit-kept',
    what: '評分送出成功後送出鈕還在',
    harness: true,
    expectRed: ['T-rating'],
    apply: (src) => replaceOnce(src, /\{!submitted && </, '{(true) && <'),
  },
  {
    id: 'rating-ignores-field-readonly',
    what: 'Rating 不看 Field 的 readonly(送出後還是一排可以點的星)',
    file: 'components/Rating/rating.tsx',
    expectRed: ['T-rating'],
    apply: (src) => replaceOnce(src, /readOnlyProp \|\| resolvedMode === 'readonly' \|\| resolvedMode === 'view'/, 'readOnlyProp'),
  },
  {
    id: 'rating-focus-lost',
    what: '評分送出成功後送出鈕收掉,焦點沒人接(掉到 body)',
    harness: true,
    expectRed: ['T-rating'],
    apply: (src) => replaceOnce(src, /formRef\.current\?\.focus\(\)/, 'void 0'),
  },
  {
    id: 'rating-landing-ring',
    what: '評分用鍵盤送出後,整張表單外面多一圈焦點框',
    harness: true,
    expectRed: ['T-rating'],
    apply: (src) => replaceOnce(src, /className="focus-visible:outline-none" aria-label="為這次服務評分"/, 'aria-label="為這次服務評分"'),
  },
  {
    id: 'invite-row-kept-after-submit',
    what: '分享名單的邀請欄寄出後不清空',
    file: 'stories-helpers/scene/project-members.tsx',
    expectRed: ['T-format', 'T-invite'],
    apply: (src) => replaceOnce(src, /done\('已寄出邀請'\)\(\); form\.reset\(\)/, "done('已寄出邀請')()"),
  },
  {
    id: 'invite-dialog-kept-after-submit',
    what: '邀請成員對話框寄出後不關,剛寄出的內容還在',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-invite'],
    apply: (src) => replaceOnce(src, /(title: '邀請已寄出'[^\n]*\n) {6}setOpen\(false\)\n/, '$1'),
  },
  {
    id: 'invite-blank-enabled',
    what: '邀請成員對話框還沒填 Email,「寄出邀請」就可按',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-invite'],
    apply: (src) => replaceOnce(src, /soleRequiredField: 'email',\n/, ''),
  },
  {
    id: 'invite-dialog-format-unchecked',
    what: '邀請成員對話框沒接格式檢查,打錯的 Email 也寄得出去',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-invite'],
    apply: (src) => replaceOnce(src, /'Email 必填' : [^\n]*\n/, "'Email 必填' : undefined),\n"),
  },
  {
    id: 'invite-dialog-space-rejected',
    what: '邀請成員對話框改用一般文字欄,貼上的地址尾巴多一個空格就報格式不正確',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-invite'],
    apply: (src) => replaceOnce(src, /<Input type="email" placeholder="name@company\.com"/, '<Input inputMode="email" placeholder="name@company.com"'),
  },
  {
    id: 'email-space-rejected-steps',
    what: 'Email 欄改用一般文字欄,貼上的地址尾巴多一個空格就報格式不正確',
    file: 'components/Steps/steps.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /<Input type="email" autoComplete="email"/, '<Input inputMode="email" autoComplete="email"'),
  },
  {
    id: 'email-space-rejected-sheet',
    what: 'Email 欄改用一般文字欄,貼上的地址尾巴多一個空格就報格式不正確',
    file: 'components/Sheet/sheet.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /<Input type="email" /, '<Input '),
  },
  {
    id: 'email-space-rejected-update-form',
    what: 'Email 欄改用一般文字欄,貼上的地址尾巴多一個空格就報格式不正確',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /<Input type="email" \{/, '<Input {'),
  },
  {
    id: 'email-space-rejected-create-form',
    what: 'Email 欄改用一般文字欄,貼上的地址尾巴多一個空格就報格式不正確',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /<Input type="email" placeholder="pm@company\.com"/, '<Input placeholder="pm@company.com"'),
  },
  {
    id: 'email-blank-says-format-steps',
    what: 'Email 沒填就送出,報的是格式不正確而不是必填',
    file: 'components/Steps/steps.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /!String\(v\)\.trim\(\) \? '電子郵件必填' : /, ''),
  },
  {
    id: 'email-blank-says-format-sheet',
    what: 'Email 沒填就送出,報的是格式不正確而不是必填',
    file: 'components/Sheet/sheet.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /!String\(v\)\.trim\(\) \? 'Email 必填' : /, ''),
  },
  {
    id: 'email-blank-says-format-update-form',
    what: 'Email 沒填就送出,報的是格式不正確而不是必填',
    file: 'components/Field/field.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /(function UpdateProjectSettingsForm[\s\S]*?)!String\(v\)\.trim\(\) \? 'Email 必填' : /, '$1'),
  },
  {
    id: 'email-native-bubble',
    what: '有 type="email" 的表單沒寫 noValidate,打錯時瀏覽器先跳自己的提示',
    file: 'components/Steps/steps.stories.tsx',
    expectRed: ['T-email'],
    apply: (src) => replaceOnce(src, /<form noValidate /, '<form '),
  },
  // ── 標了必填、空白照樣送得出去(BL-976)──
  {
    id: 'panel-required-unchecked',
    what: '並排面板的必填欄位沒接驗證,清空也存得進去',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-required'],
    apply: (src) => replaceOnce(src, /\n {4}validate: \{ name: [^\n]*'狀態名稱必填'\) \},/, ''),
  },
  {
    id: 'panel-submit-detached',
    what: '面板頁尾的「儲存」沒有指到那張表單(表單在頁尾外面),按了沒反應',
    file: 'stories-helpers/scene/save-buttons.tsx',
    expectRed: ['T-required'],
    apply: (src) => replaceOnce(src, /type="submit" form=\{formId\}/, 'type="submit"'),
  },
  {
    id: 'panel-focus-hidden-copy',
    what: '並排面板還焦點時拿第一顆筆(表頭量寬用的隱形那一份,接不到焦點),關掉面板或刪掉一列之後焦點掉到對話框或頁面上',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-panel-focus'],
    apply: (src) => replaceOnce(src, /pencils\.find\(\(el\) => getComputedStyle\(el\)\.visibility === 'visible'\)/, 'pencils[0]'),
  },
  {
    id: 'project-required-unchecked',
    what: '專案設定的必填欄位沒接驗證,清空也存得進去',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-required'],
    apply: (src) => replaceOnce(src, /(initialValues: \{ name: savedName[^\n]*\n[^\n]*\n) {4}validate: [^\n]*\n/, '$1'),
  },
  // ── 分頁的設定對話框:每一頁各自存(dialog.spec.md「Footer 按鈕」)──
  {
    id: 'settings-closes-after-save',
    what: '專案設定存完就把對話框關掉',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /toast\(\{ variant: 'success', title: '專案設定已儲存' \}\)/, "toast({ variant: 'success', title: '專案設定已儲存' }); setOpen(false)"),
  },
  {
    id: 'settings-footer-back',
    what: '專案設定底下又長出頁尾的「取消 / 儲存」',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /<\/Tabs>\n {8}<DiscardChangesDialog open=\{discardOpen\} onOpenChange=\{setDiscardOpen\} onConfirm=\{\(\) => \{ form\.reset\(\)/, (m) => `<DialogFooter><Button variant="primary">儲存</Button></DialogFooter>${m}`),
  },
  {
    id: 'settings-close-unasked',
    what: '專案設定有沒存的修改,按 × 不問就關',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /\(!next && form\.isDirty \? setDiscardOpen\(true\) : setOpen\(next\)\)/, 'setOpen(next)'),
  },
  {
    id: 'settings-role-not-kept',
    what: '專案設定的名單沒有留在對話框外面,關掉再打開,換過的角色又回到原樣',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /setDiscardOpen\(true\) : setOpen\(next\)\)\}/, 'setDiscardOpen(true) : (setMembers(PROJECT_MEMBERS), setOpen(next)))}'),
  },
  {
    id: 'settings-member-not-added',
    what: '「新增成員」選了人、按了新增、也跳了 Toast,名單卻沒有多出那一列',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /onAdd=\{\(added\) => \{ onMembersChange\(\(prev\) => \[\.\.\.prev, \.\.\.added\]\); setQuery\(''\) \}\}/, "onAdd={() => setQuery('')}"),
  },
  {
    id: 'settings-member-query-kept',
    what: '「成員」搜尋到一半按「新增成員」,加完沒有清掉搜尋詞:名單還停在「找不到」,看起來像沒加進去',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /(onMembersChange\(\(prev\) => \[\.\.\.prev, \.\.\.added\]\));? setQuery\(''\)/, '$1'),
  },
  {
    id: 'settings-member-search-name-only',
    what: '「成員」的搜尋只比姓名,打職稱或 Email 找不到人',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /\[m\.name, m\.email, m\.role\]/, '[m.name]'),
  },
  {
    id: 'settings-member-none-as-no-match',
    what: '「成員」全部移除之後寫「找不到符合「」的成員」,還叫人清除搜尋',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /const noMembers = members\.length === 0/, 'const noMembers = false'),
  },
  {
    id: 'settings-tab-drops-edits',
    what: '專案設定切到別頁就把改到一半的字丟掉',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-tabs'],
    apply: (src) => replaceOnce(src, /<Tabs value=\{page\} onValueChange=\{setPage\}>/, '<Tabs value={page} onValueChange={(next) => { form.reset(); setPage(next) }}>'),
  },
  // ── 邀請欄打錯 Email,字沒畫在欄位下方(BL-976)──
  {
    id: 'invite-row-native-bubble',
    what: '分享名單的邀請欄打錯 Email,瀏覽器搶先跳它自己的提示(`<form>` 沒有 noValidate)',
    file: 'stories-helpers/scene/project-members.tsx',
    expectRed: ['T-format'],
    apply: (src) => replaceOnce(src, /<form noValidate /, '<form '),
  },
  {
    id: 'invite-row-format-unchecked',
    what: '分享名單的邀請欄沒接格式檢查,打錯的 Email 也寄得出去',
    file: 'stories-helpers/scene/project-members.tsx',
    expectRed: ['T-format'],
    apply: (src) => replaceOnce(src, /validate: \{ email: \(v\) => \(!String\(v\)\.trim\(\) \|\| [^\n]*\n/, ''),
  },
  {
    id: 'invite-row-blank-complains',
    what: '分享名單的邀請欄空白時離開也報錯(剛寄出一封就跳紅字)',
    file: 'stories-helpers/scene/project-members.tsx',
    expectRed: ['T-format'],
    apply: (src) => replaceOnce(src, /!String\(v\)\.trim\(\) \|\| /, ''),
  },
  // ── 2026-10-07:放在浮層裡、送出成功就關的表單(獨立驗證抓到:送出成功沒跳提示、建立表單再打開還留著上次的字)──
  {
    id: 'toast-dialog-removed',
    what: 'Dialog「表單」送出成功不跳 Toast(直接關)',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-dialog'],
    apply: (src) => replaceOnce(src, /toast\(\{ variant: 'success', title: '專案已建立' \}\)/, 'void 0'),
  },
  {
    id: 'dialog-no-reset-on-open',
    what: 'Dialog「表單」打開時不 reset()(送出成功關掉再打開,上次打的字還在)',
    file: 'components/Dialog/dialog.stories.tsx',
    expectRed: ['T-dialog'],
    // 錨在「表單」那一則的函式裡(同下方 Sheet「建立新專案」的寫法):overlay 33fedbce 在同檔加了「邀請成員」(InviteMemberDialog),
    // 也是打開時 reset(),只認 `if (next) form.reset()` 會命中 2 次、突變建置直接失敗
    // 只拿掉 reset()、條件留著:後面接著「改過還沒存就先問」的 else(BL-975),條件改成 false 會連打開都走進那一支,浮層開不了
    apply: (src) => replaceOnce(src, /(function CreateProjectDialogForm\(\) \{[\s\S]*?)if \(next\) form\.reset\(\)/, '$1if (next) void 0'),
  },
  {
    id: 'toast-sheet-edit-removed',
    what: 'Sheet「編輯成員詳情」送出成功不跳 Toast(直接關)',
    file: 'components/Sheet/sheet.stories.tsx',
    expectRed: ['T-sheet'],
    apply: (src) => replaceOnce(src, /toast\(\{ variant: 'success', title: '成員資料已儲存' \}\)/, 'void 0'),
  },
  {
    id: 'sheet-create-no-reset-on-open',
    what: 'Sheet「建立新專案」打開時不 reset()',
    file: 'components/Sheet/sheet.stories.tsx',
    expectRed: ['T-sheet'],
    apply: (src) => replaceOnce(src, /(function CreateProjectSheet\(\) \{[\s\S]*?)if \(next\) form\.reset\(\)/, '$1if (next) void 0'),
  },
]

// ─── harness(打包進空白頁)──────────────────────────────────────────────────
// 兩張表的欄位同名(name / ownerEmail),更新表單在 DOM 前面、建立表單在後面 —— 同 field.stories.tsx「表單驗證」。
const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { createPortal, flushSync } from 'react-dom'
import { FieldDescription } from '@/design-system/components/Field/field'
import { toast as sonnerToast } from 'sonner'
import { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Button } from '@/design-system/components/Button/button'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Field, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import { FieldInnerLayerProvider } from '@/design-system/components/Field/field-context'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { Slider } from '@/design-system/components/Slider/slider'
import { Rating } from '@/design-system/components/Rating/rating'
import { Switch } from '@/design-system/components/Switch/switch'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { isFormResetting, useFormReset } from '@/design-system/hooks/use-form-reset'
import { Popover, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/design-system/components/HoverCard/hover-card'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { FormValidation } from '@/design-system/components/Field/field.stories'
import { Default as InviteDialog, SidePanelInDialog, WithForm as DialogWithForm, WithTabsInHeader } from '@/design-system/components/Dialog/dialog.stories'
import { CreateProjectRight, EditUserRight } from '@/design-system/components/Sheet/sheet.stories'
import { Default as StepsForm } from '@/design-system/components/Steps/steps.stories'
import { RowRemovalFocusOpen } from '@/design-system/patterns/element-anatomy/item-anatomy.stories'

const validate = {
  name: (v) => (String(v).trim() ? undefined : '專案名稱必填'),
  ownerEmail: (v) => (/^\\S+@\\S+\\.\\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
}

// withClear:欄位旁的「清除」鈕(tabIndex=-1,不改 Tab 順序)—— 經 getInputProps 的 onChange 清空(規則 5 清錯誤)
// 再把焦點放回輸入框。它跟輸入框同一行,錯誤訊息長在下面推不到它(R1-refocus 只量焦點回來之後的事)。
function TextField({ form, name, label, withClear = false }) {
  const error = form.errors[name]
  const props = form.getInputProps(name)
  return (
    <div>
      <label>{label}<input {...props} aria-invalid={error ? true : undefined} /></label>
      {withClear ? (
        <button type="button" tabIndex={-1} data-clear-for={name}
          onClick={(e) => { props.onChange(''); e.currentTarget.parentElement.querySelector('input').focus() }}>清除</button>
      ) : null}
      {error ? <p role="alert" data-error-for={name}>{error}</p> : null}
    </div>
  )
}

function DemoForm({ label, intent, initialValues }) {
  const [submits, setSubmits] = React.useState(0)
  const [clicks, setClicks] = React.useState({ submit: 0, reset: 0 }) // 這一下 click 有沒有落在按鈕上
  const form = useFormValidation({ initialValues, intent, validate, onSubmit: () => { setSubmits((n) => n + 1) } })
  return (
    <form aria-label={label} data-submits={submits} data-submit-clicks={clicks.submit} data-reset-clicks={clicks.reset} onSubmit={form.handleSubmit}>
      <TextField form={form} name="name" label="專案名稱" />
      <TextField form={form} name="ownerEmail" label="負責人 Email" withClear />
      <button type="submit" disabled={form.submitDisabled} onClick={() => setClicks((c) => ({ ...c, submit: c.submit + 1 }))}>送出</button>
      <button type="button" data-reset onClick={() => { setClicks((c) => ({ ...c, reset: c.reset + 1 })); form.reset() }}>重設</button>
    </form>
  )
}

// WM 的寫法:沒有 <form>,footer 按鈕 onClick={() => void form.handleSubmit()} 不帶 event。兩區欄位與上面兩張表同名,
// 「類型資訊」在前、「新增類型」在後 —— 同 WM TypeSettingsDialog 的 InformationTab 與巢狀 CreateTypeDialog。
function FooterSubmitPanel({ label, intent, initialValues }) {
  const [clicks, setClicks] = React.useState(0)
  const form = useFormValidation({ initialValues, intent, validate: { name: validate.name }, onSubmit: () => {} })
  return (
    <section aria-label={label} data-clicks={clicks}>
      <TextField form={form} name="name" label="類型名稱" />
      <button type="button" data-footer-submit onClick={() => { setClicks((n) => n + 1); void form.handleSubmit() }}>建立</button>
    </section>
  )
}

// 沒走 getInputProps 的控件(勾選框用 setFieldValue 自接、自己寫 name,form-validation.spec.md v1 邊界 (a))沒有歸屬標記,
// 只能靠被送出的 <form> 界定;兩張表的勾選框同名。
function AgreeForm({ label }) {
  const form = useFormValidation({
    initialValues: { agree: false },
    validate: { agree: (v) => (v ? undefined : '請勾選同意條款') },
    onSubmit: () => {},
  })
  return (
    <form aria-label={label} onSubmit={form.handleSubmit}>
      <label>
        <input type="checkbox" name="agree" checked={form.values.agree} onChange={(e) => form.setFieldValue('agree', e.target.checked)} />
        同意條款
      </label>
      {form.errors.agree ? <p role="alert" data-error-for="agree">{form.errors.agree}</p> : null}
      <button type="submit">送出</button>
    </form>
  )
}

// R2d-drag 的儀器:這一下真的變成原生拖曳了嗎、按下 / 取消的是哪個 pointer、dragend 有沒有到 window
window.__dragReset = () => { window.__drag = { pointerdown: [], pointercancel: [], dragstart: 0, dragend: 0, mouseup: 0, click: 0 } }
window.__dragReset()
for (const t of ['pointerdown', 'pointercancel']) window.addEventListener(t, (e) => { window.__drag[t].push(e.pointerType + '#' + e.pointerId) }, true)
for (const t of ['dragstart', 'dragend', 'mouseup', 'click']) window.addEventListener(t, () => { window.__drag[t] += 1 }, true)

// R2d-drag 第三段:拖曳一開始就被移出頁面的連結(像先把被拖的那一列藏起來的清單)—— dragend 送到已離開頁面的它,
// 到不了 window;pointercancel 在它離開之前就派送完(實測)
function DetachOnDragLink() {
  const [gone, setGone] = React.useState(false)
  return gone ? null : <a href="#drag-help-2" data-drag-detach onDragStart={() => { setTimeout(() => setGone(true), 0) }}>拖曳後移除的連結</a>
}

// ── 對話框裡的更新表單(R-return / R4-dialog / R4-one-layer / R9-* / R4-saved)──
// 受控 open、沒有 DialogTrigger(WM 13 支對話框表單的寫法);onSubmit 是 async(await 期間 = 忙碌)。送出鈕用 DS Button:
// loading 接 isSubmitting、disabled 接 submitDisabled;consumer 的 onClick 計數「這一下有沒有真的落到按鈕上」。
// 「控件自己的彈出層開著時 Esc 只關彈出層」那一列用可打字的 DatePicker。
function DialogForm() {
  const [open, setOpen] = React.useState(false)
  const [submits, setSubmits] = React.useState(0)
  const [clicks, setClicks] = React.useState(0)
  const form = useFormValidation({
    initialValues: { name: '產品路線圖', due: '2026-03-12' },
    intent: 'update',
    validate: { name: (v) => (String(v).trim() ? undefined : '專案名稱必填') },
    // await 期間 = 忙碌;多久由量具決定(window.__releaseDialogSubmit),不用固定毫秒當「還在忙」的代理 —— 慢機器上固定 1500ms 會在量完之前就結束(M37)
    onSubmit: async () => { setSubmits((n) => n + 1); await new Promise((r) => { window.__releaseDialogSubmit = r }) },
  })
  return (
    <section aria-label="對話框表單" data-submits={submits} data-submit-clicks={clicks}>
      <button type="button" data-open-dialog onClick={() => setOpen(true)}>開啟設定</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="form-dialog" height="hug" width={480}>
          <DialogHeader><DialogTitle>專案設定</DialogTitle></DialogHeader>
          <DialogBody>
            <form aria-label="對話框設定" onSubmit={form.handleSubmit}>
              <label>專案名稱<input {...form.getInputProps('name')} /></label>
              <label>截止日<DatePicker aria-label="截止日" typeable {...form.getInputProps('due')} /></label>
              <p data-due>{form.values.due}</p>
              <Button type="submit" variant="primary" data-dialog-submit loading={form.isSubmitting} disabled={form.submitDisabled} onClick={() => setClicks((c) => c + 1)}>儲存變更</Button>
              <button type="button" data-dialog-next>之後的按鈕</button>
            </form>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </section>
  )
}

// 忙碌鈕本身(R9-busy):不經 hook —— hook 自己有重入防護、送出中 submitDisabled 也為 true(握著焦點時本來就走可聚焦的停用),
// 兩者都會掩蓋 Button 的 loading 路徑。這裡只有 loading:送出 → 忙碌,直到量具放行;submit 事件與 consumer onClick 各自計數。
function BusyFixture() {
  const [busy, setBusy] = React.useState(false)
  const [submits, setSubmits] = React.useState(0)
  const [clicks, setClicks] = React.useState(0)
  window.__releaseBusy = () => setBusy(false)
  return (
    <form aria-label="忙碌鈕" data-busy-submits={submits} data-busy-clicks={clicks}
      onSubmit={(e) => { e.preventDefault(); setSubmits((n) => n + 1); setBusy(true) }}>
      <label>備註<input name="memo" defaultValue="" /></label>
      <Button type="submit" variant="primary" data-busy-submit loading={busy} onClick={() => setClicks((c) => c + 1)}>送出備註</Button>
    </form>
  )
}

// ── 欄位自己的值與錯誤(R8-stale / N-* / L-external)──
// 「代號」沒有 validate:它的錯誤只來自 onSubmit(代號被別的專案用了,換名稱就好 —— 跨欄位的業務錯誤)
function StaleErrorForm() {
  const [submits, setSubmits] = React.useState(0)
  const form = useFormValidation({
    initialValues: { name: '官網改版', code: 'WEB' },
    validate: { name: validate.name },
    onSubmit: (v) => { setSubmits((n) => n + 1); return v.name === '官網改版' ? { code: '同名專案已使用這個代號' } : undefined },
  })
  return (
    <form aria-label="專案代號" data-submits={submits} onSubmit={form.handleSubmit}>
      <TextField form={form} name="name" label="專案名稱" />
      <TextField form={form} name="code" label="代號" />
      <button type="submit">送出</button>
    </form>
  )
}
// 停用、唯讀的欄位不驗(form-validation.spec.md「Submit 驗證」):validate 照規格寫法,鎖著回 undefined;window.__unlock() 解鎖當對照
function LockedFieldsForm() {
  const [locked, setLocked] = React.useState(true)
  const [submits, setSubmits] = React.useState(0)
  window.__unlock = () => setLocked(false)
  const form = useFormValidation({
    initialValues: { code: 'WEB-2026-0001', note: '匯入時帶進來的長說明', owner: '' },
    validate: { owner: (v) => (locked || v ? undefined : '請選擇負責人') },
    onSubmit: () => { setSubmits((n) => n + 1) },
  })
  return (
    <form aria-label="匯入的專案" data-submits={submits} onSubmit={form.handleSubmit}>
      <Input {...form.getInputProps('code')} aria-label="代號" maxLength={4} disabled={locked} />
      <Textarea {...form.getInputProps('note')} aria-label="說明" maxLength={4} readOnly={locked} />
      <Input {...form.getInputProps('owner')} aria-label="負責人" disabled={locked} />
      <output>{Object.keys(form.errors).sort().join(',')}</output>
      <button type="submit">送出</button>
    </form>
  )
}
function FieldFamily() {
  const [price, setPrice] = React.useState(2490)
  const [priceLocale, setPriceLocale] = React.useState()
  window.__setPriceLocale = setPriceLocale
  const [doc, setDoc] = React.useState('')
  const [site, setSite] = React.useState('https://acme.com')
  window.__setDoc = setDoc
  window.__setSite = setSite
  return (
    <>
      <StaleErrorForm />
      <LockedFieldsForm />
      <NumberInput aria-label="單價" locale={priceLocale} value={price} onChange={(v) => { window.__prices.push(String(v)); setPrice(v) }} />
      {['view', 'readonly', 'disabled'].flatMap((mode) => [null, undefined, '', 0].flatMap((value, i) => [{ prefix: '$' }, { suffix: '%' }, {}].map((unit, n) => (
        <div key={mode + i + n} data-empty-price={[mode, ['null', 'undefined', '空字串', '0'][i], unit.prefix ?? unit.suffix ?? '沒有單位'].join(' ')}><NumberInput aria-label="折扣" mode={mode} value={value} {...unit} /></div>
      ))))}
      <section aria-label="文件"><LinkInput aria-label="文件連結" value={doc} onChange={setDoc} /></section>
      <section aria-label="官網"><LinkInput aria-label="官網連結" value={site} onChange={setSite} /></section>
      <LateLink />
      <button type="button" data-elsewhere>別處</button>
    </>
  )
}
// 存完才換值的網址欄:送出的先記著,__saveLate() 才換
function LateLink() {
  const [late, setLate] = React.useState('')
  window.__lateSent ??= []
  window.__saveLate = (v) => { window.__lateSent = []; setLate(v) }
  return <section aria-label="規格"><LinkInput aria-label="規格連結" value={late} onChange={(v) => window.__lateSent.push(v)} /></section>
}
window.__prices = []

const CODES = [{ value: '+886', label: '+886' }, { value: '+81', label: '+81' }]
// 輸入框後面各接一種控件:名字 = 欄位標籤(上傳按鈕再加自己的字);角色與期望值在量具的 GROUP_SECONDS
const SECONDS = {
  Input: <Input />, Textarea: <Textarea />, NumberInput: <NumberInput />, LinkInput: <LinkInput />, Select: <Select options={CODES} />,
  Combobox: <Combobox options={CODES} />, DatePicker: <DatePicker />, TimePicker: <TimePicker />, PeoplePicker: <PeoplePicker people={[]} />,
  Checkbox: <Checkbox />, Switch: <Switch />, FileUpload: <FileUpload variant="button" buttonLabel="附上照片" />, FileUploadDropzone: <FileUpload>把照片拖到這裡</FileUpload>,
}
// 原生控件:使用端可以用原生 <label> 命名(G-own-label)
const OWN_LABEL = {
  Input: (p) => <Input {...p} />, Textarea: (p) => <Textarea {...p} />, NumberInput: (p) => <NumberInput {...p} />,
  LinkInput: (p) => <LinkInput {...p} />, Checkbox: (p) => <Checkbox {...p} />, Switch: (p) => <Switch {...p} />,
}
// 說明:包在自己的小元件裡;後來才出現又收掉的那一個,狀態在 Field 裡面、Field 不重繪(G-description)
const Hint = ({ id, children }) => <div><FieldDescription id={id}>{children}</FieldDescription></div>
function LateHint() {
  const [shown, setShown] = React.useState(false)
  window.__showHint = setShown
  return shown ? <FieldDescription>甲</FieldDescription> : null
}
const DESCRIBED = {
  none: <Input />,
  direct: <><Input /><FieldDescription>甲</FieldDescription></>,
  wrapped: <><Input /><Hint>甲</Hint></>,
  beside: <div><Input /><FieldDescription>甲</FieldDescription></div>,
  'own-id': <><Input /><Hint id="own-hint">甲</Hint></>,
  'two-direct': <><Input /><FieldDescription>甲</FieldDescription><FieldDescription>乙</FieldDescription></>,
  'two-wrapped': <><Input /><Hint>甲</Hint><Hint>乙</Hint></>,
  mixed: <><Input /><Hint>甲</Hint><Hint id="own-second">乙</Hint><FieldDescription>丙</FieldDescription></>,
  count: <><Input showCount maxLength={8} /><Hint>甲</Hint></>,
  late: <><Input /><LateHint /></>,
}
// 第一次畫出來那一刻(還沒交給瀏覽器畫)就看:包起來的說明不能晚一拍才接上
window.__firstDescribed = () => {
  const host = document.body.appendChild(document.createElement('div')), one = createRoot(host)
  flushSync(() => one.render(<Field><Input /><Hint>甲</Hint></Field>))
  const text = document.getElementById(host.querySelector('input').getAttribute('aria-describedby'))?.textContent ?? null
  one.unmount(); host.remove()
  return text
}
// 第一個控件:觸發欄位都不是原生元素(日期區間的 id 在外框上);勾選框是原生按鈕,當對照
const FIRSTS = {
  Select: <Select options={CODES} />, Combobox: <Combobox options={CODES} />, PeoplePicker: <PeoplePicker people={[]} />,
  DatePicker: <DatePicker />, DateRange: <DatePicker.Range />, TimePicker: <TimePicker />, NumberInput: <NumberInput defaultValue={3} />,
  Checkbox: <Checkbox />, Switch: <Switch />, LinkValue: <LinkInput value="https://acme.com" onChange={() => {}} />,
}
function FieldLabelClicks() {
  window.__labelClicks = window.__labelClicks ?? { own: 0, prevented: 0 }
  return (
    <>
      {['edit', 'readonly', 'disabled'].map((mode) => Object.entries(FIRSTS).map(([kind, first]) => (
        <div key={mode + kind} data-label={[mode, kind].join('-')}><Field mode={mode}><FieldLabel>證號 {kind}</FieldLabel>{first}</Field></div>
      )))}
      <div data-label="own"><Field><FieldLabel onClick={() => { window.__labelClicks.own += 1 }}>部門</FieldLabel><Select options={CODES} /></Field></div>
      <div data-label="prevented"><Field><FieldLabel onClick={(e) => { window.__labelClicks.prevented += 1; e.preventDefault() }}>職稱</FieldLabel><Select options={CODES} /></Field></div>
    </>
  )
}
// 狀態在 Field 裡面的小元件:換位置 / 出現 / 收掉時 Field 不重繪(G-first)
function InnerSwap() {
  const [moved, setMoved] = React.useState(false)
  window.__innerSwap = () => setMoved(true)
  const pair = [<Input key="a" />, <Input key="b" />]
  return moved ? [pair[1], pair[0]] : pair
}
function SelfShown({ from, on }) {
  const [shown, setShown] = React.useState(!on)
  window[from] = () => setShown(on)
  return shown ? <Input /> : null
}
// 從 Field 裡打開的浮層:最後才打開(先開著會擋住前面每一格的點擊)
const PICKER = <><Input placeholder="搜尋單位" /><Switch /><SegmentedControl type="single" defaultValue="all"><SegmentedControlItem value="all">全部單位</SegmentedControlItem></SegmentedControl>
  <FileUpload variant="button" buttonLabel="附上照片" /><Select options={CODES} /></>
function FieldPopups() {
  const [open, setOpen] = React.useState(false)
  window.__openPopups = () => setOpen(true)
  return (
    <div data-pair="popups"><Field><FieldLabel>負責單位</FieldLabel><div><Input />
      <Popover open={open}><PopoverTrigger asChild><Button>選單位</Button></PopoverTrigger><PopoverContent data-pair="popover">{PICKER}</PopoverContent></Popover>
      <HoverCard open={open}><HoverCardTrigger asChild><Button>看單位</Button></HoverCardTrigger><HoverCardContent data-pair="hover-card">{PICKER}</HoverCardContent></HoverCard>
    </div></Field></div>
  )
}
function FieldGroupPairs() {
  const [withCode, setWithCode] = React.useState(true)
  window.__dropFirst = () => setWithCode(false)
  const [moved, setMoved] = React.useState(false)
  window.__moveFirst = () => setMoved(true)
  const swapped = [<Input key="a" data-a="" />, <Input key="b" data-b="" />]
  return (
    <>
      {Object.entries(SECONDS).map(([kind, second]) => (
        <div key={kind} data-pair={kind}><Field><FieldLabel>證號 {kind}</FieldLabel><div><Input />{second}</div></Field></div>
      ))}
      {['readonly', 'disabled'].map((mode) => Object.entries(SECONDS).map(([kind, second]) => ['after', 'before'].map((side) => (
        <div key={mode + kind + side} data-pair={[mode, kind, side].join('-')} data-idle=""><Field mode={mode}><FieldLabel>證號 {kind}</FieldLabel>
          <div>{side === 'before' && second}<Input defaultValue="A123456789" />{side === 'after' && second}</div></Field></div>
      ))))}
      <div data-pair="own-name"><Field><FieldLabel>聯絡方式</FieldLabel><div>
        <Select aria-label="國碼" options={CODES} /><Input aria-label="電話號碼" />
        <DatePicker aria-label="可聯絡日期" /><TimePicker aria-label="可聯絡時間" />
      </div></Field></div>
      {Object.entries(OWN_LABEL).map(([kind, make]) => (
        <div key={kind} data-pair={'own-label-' + kind}><Field><FieldLabel>聯絡方式</FieldLabel><div>
          <Input /><label htmlFor={'own-' + kind}>分機 {kind}</label>{make({ id: 'own-' + kind })}<label>備用 {kind}{make({})}</label>{make({ id: 'bare-' + kind })}
        </div></Field></div>
      ))}
      <div data-pair="takeover"><Field><FieldLabel>手機</FieldLabel><div>{withCode && <Input />}<Input data-second="" /></div></Field></div>
      <div data-pair="first-late"><Field><FieldLabel>手機</FieldLabel><div>{moved && <Input />}{moved && <Select options={CODES} />}<Input /><Input /></div></Field></div>
      <div data-pair="first-remount"><Field><FieldLabel>手機</FieldLabel><div><Input key={String(moved)} /><Input /></div></Field></div>
      <div data-pair="first-inner-swap"><Field><FieldLabel>手機</FieldLabel><div><InnerSwap /></div></Field></div>
      <div data-pair="first-inner-gone"><Field><FieldLabel>手機</FieldLabel><div><SelfShown from="__hideFirst" on={false} /><SelfShown from="__showMiddle" on /><Input /></div></Field></div>
      <div data-pair="first-swap"><Field><FieldLabel>手機</FieldLabel><div>{moved ? [swapped[1], swapped[0]] : swapped}</div></Field></div>
      {Object.entries(DESCRIBED).map(([kind, content]) => <div key={kind} data-pair={'described-' + kind}><Field><FieldLabel>帳號</FieldLabel>{content}</Field></div>)}
      <div data-pair="cell"><Field><FieldLabel>明細</FieldLabel><div>
        <FieldInnerLayerProvider table><Input data-cell="" /></FieldInnerLayerProvider><Input data-after-table="" />
      </div></Field></div>
      <FieldPopups />
    </>
  )
}

// 控件自己給 id(G-own-id):[名稱, 標籤該指的 id('' = Field 自己的 id), 內容]。前面那些一開始就對,帶 step 的按過 window.__ownStep 之後才量
const OWN_KINDS = {
  Input: (p) => <Input {...p} />, Textarea: (p) => <Textarea {...p} />, NumberInput: (p) => <NumberInput {...p} />, LinkInput: (p) => <LinkInput {...p} />,
  Select: (p) => <Select options={CODES} {...p} />, Combobox: (p) => <Combobox options={CODES} {...p} />, DatePicker: (p) => <DatePicker {...p} />,
  DateRange: (p) => <DatePicker.Range {...p} />, TimePicker: (p) => <TimePicker {...p} />, PeoplePicker: (p) => <PeoplePicker people={[]} {...p} />,
  Checkbox: (p) => <Checkbox {...p} />, Switch: (p) => <Switch {...p} />, Dropzone: (p) => <FileUpload {...p}>把照片拖到這裡</FileUpload>,
}
// 唯讀的拖放區沒有觸發的那一塊,只列檔案:給不給 id 都沒有東西可指
const ownKindsIn = (mode) => Object.entries(OWN_KINDS).filter(([kind]) => mode !== 'readonly' || kind !== 'Dropzone')
// 狀態在自己的小元件裡:出現、收掉、換 id 時 Field 不重繪
function OwnStep({ children }) {
  const [after, setAfter] = React.useState(false)
  React.useEffect(() => { (window.__ownSteps ??= new Set()).add(setAfter); window.__ownStep = () => window.__ownSteps.forEach((set) => set(true)); return () => { window.__ownSteps.delete(setAfter) } }, [])
  return children(after)
}
const OWN_CASES = [
  ...['edit', 'readonly', 'disabled'].flatMap((mode) => ownKindsIn(mode).map(([kind, make]) => [mode + '-' + kind, 'own-' + mode + kind, make({ id: 'own-' + mode + kind }), { mode }])),
  ...['edit', 'readonly', 'disabled'].flatMap((mode) => ownKindsIn(mode).map(([kind, make]) => ['none-' + mode + '-' + kind, '', make({}), { mode }])),
  ['before', 'o-before', <><Input id="o-before" /><Input /></>], ['after', '', <><Input /><Input id="o-after" /></>], ['both', 'o-one', <><Input id="o-one" /><Input id="o-two" /></>],
  ['html-for', 'o-second', <><Input id="o-first" /><Input id="o-second" /></>, { htmlFor: 'o-second' }],
  ['group', '', <CheckboxGroup><Checkbox value="a" label="甲" /><Checkbox value="b" label="乙" id="o-option" /></CheckboxGroup>],
  ['cell', '', <><FieldInnerLayerProvider table><Input id="o-cell" /></FieldInnerLayerProvider><FieldInnerLayerProvider><Input id="o-layer" /></FieldInnerLayerProvider><Input /></>],
  ['renamed', 'o-new', <OwnStep>{(after) => <Input id={after ? 'o-new' : 'o-old'} />}</OwnStep>],
  ['remount', 'o-again', <OwnStep>{(after) => <><Input key={String(after)} id="o-again" /><Input /></>}</OwnStep>],
  ['given', 'o-given', <OwnStep>{(after) => <Input id={after ? 'o-given' : undefined} />}</OwnStep>], ['dropped', '', <OwnStep>{(after) => <Input id={after ? undefined : 'o-dropped'} />}</OwnStep>],
  ['late-plain', '', <><OwnStep>{(after) => after && <Input />}</OwnStep><Input id="o-later" /></>], ['late-own', 'o-early', <><OwnStep>{(after) => after && <Input id="o-early" />}</OwnStep><Input /></>],
  ['swap', 'o-back', <OwnStep>{(after) => { const pair = [<Input key="a" />, <Input key="b" id="o-back" />]; return after ? [pair[1], pair[0]] : pair }}</OwnStep>],
  ['gone-own', '', <><OwnStep>{(after) => !after && <Input id="o-gone" />}</OwnStep><Input /></>], ['gone-plain', 'o-left', <><OwnStep>{(after) => !after && <Input />}</OwnStep><Input id="o-left" /></>],
]
const FieldOwnIds = () => OWN_CASES.map(([name, want, content, { mode, htmlFor } = {}]) => (
  <div key={name} data-pair={'id-' + name} data-want={want} data-mode={mode}><Field mode={mode}><FieldLabel htmlFor={htmlFor}>證號 {name}</FieldLabel><div>{content}</div></Field></div>
))

// 表單重設(F-reset-*):只給預設值的欄位。patch 與 reset 放在同一次更新裡(外層的 layout effect 送);通知使用端的值記在 window.__told
window.__told = []
const told = (v) => { window.__told.push(String(v)) }
const RESET_KINDS = {
  Input: (mode, next, form) => <Input form={form} aria-label="備註" mode={mode} defaultValue={next ? '新預設' : '預設'} />,
  Textarea: (mode, next, form) => <Textarea form={form} aria-label="備註" mode={mode} defaultValue={next ? '新預設' : '預設'} />,
  Checkbox: (mode, next, form) => <Checkbox form={form} aria-label="通知" mode={mode} defaultChecked={next} onCheckedChange={told} />,
  Switch: (mode, next, form) => <Switch form={form} aria-label="通知" mode={mode} defaultChecked={next} onCheckedChange={told} />,
  RadioGroup: (mode, next, form) => <RadioGroup form={form} aria-label="方案" mode={mode} defaultValue={next ? 'b' : 'a'} onValueChange={told}><RadioGroupItem value="a" /><RadioGroupItem value="b" /><RadioGroupItem value="c" /></RadioGroup>,
  Slider: (mode, next, form) => <Field mode={mode}><Slider form={form} aria-label="音量" name="volume" defaultValue={[next ? 60 : 20]} onValueChange={told} /></Field>,
  Select: (mode, next, form) => <Select form={form} aria-label="單位" name="unit" mode={mode} defaultValue={next ? 'b' : 'a'} onChange={told} options={[{ value: 'a', label: '甲' }, { value: 'b', label: '乙' }, { value: 'c', label: '丙' }]} />,
  Rating: (mode, next, form) => <Field mode={mode}><Rating aria-label="評分" defaultValue={next ? 4 : 1} onChange={told} /></Field>,
  SegmentedControl: (mode, next, form) => <Field mode={mode}><SegmentedControl type="single" aria-label="檢視" defaultValue={next ? 'b' : 'a'} onValueChange={told}><SegmentedControlItem value="a">日</SegmentedControlItem><SegmentedControlItem value="b">週</SegmentedControlItem><SegmentedControlItem value="c">月</SegmentedControlItem></SegmentedControl></Field>,
}
function ResetForm({ kind }) {
  const ref = React.useRef(null)
  const [state, setState] = React.useState({ mode: 'edit', next: false, outside: false, sent: 0 })
  window.__resetForm = (patch, reset) => setState((s) => ({ ...s, ...patch, sent: s.sent + (reset ? 1 : 0) }))
  React.useLayoutEffect(() => { if (state.sent) ref.current.reset() }, [state.sent])
  // outside:欄位放在表單外面,用 form 屬性指過去
  const field = RESET_KINDS[kind](state.mode, state.next, state.outside ? 'reset-form' : undefined)
  return (
    <div data-reset-kind={kind}>
      <form id="reset-form" ref={ref} onReset={(e) => { if (window.__cancelReset) e.preventDefault(); if (window.__stopReset) e.stopPropagation() }}>{!state.outside && field}</form>
      {state.outside && field}
    </div>
  )
}
// F-reset-late:照新版 Radix(@radix-ui/utils 0.0.8 addFormResetListener)排 —— 重設被擋住往上傳時,等這一下跑完才回報。鎖檔版本是舊的寫法,也量得到
function LateReset() {
  const form = React.useRef(null), field = React.useRef(null), other = React.useRef(null)
  React.useEffect(() => {
    const report = () => { setTimeout(() => { window.__late.push('回報 ' + isFormResetting()); other.current.click() }) }
    const el = form.current // 先記下來:React 19 開發模式重掛時 ref 比收尾早清空,拿不到就拿不掉,同一次重設報兩遍
    el.addEventListener('reset', report)
    return () => el.removeEventListener('reset', report)
  }, [])
  useFormReset(field, () => { window.__late.push('放回') })
  window.__resetLate = (cancel) => { window.__late = []; window.__cancelReset = cancel; form.current.reset(); setTimeout(() => setTimeout(() => setTimeout(() => window.__late.push('之後 ' + isFormResetting())))) }
  return <form ref={form} onReset={(e) => { if (window.__cancelReset) e.preventDefault(); e.stopPropagation() }}><input ref={field} aria-label="備註" /><button ref={other} type="button" onClick={() => window.__late.push('點擊 ' + isFormResetting())}>別的</button></form>
}
// F-reset-shadow:表單在 shadow root 裡。事件跑完 target 會被瀏覽器清掉,跑的時候也讀不到 window.event。掛上後換過預設值:Radix 放回的是掛上當時的,分得出有沒有多收
function ShadowReset() {
  const host = React.useRef(null), form = React.useRef(null), [root, setRoot] = React.useState(null), [next, setNext] = React.useState(false)
  React.useLayoutEffect(() => { setRoot(host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' })) }, [])
  React.useEffect(() => { // 掛在表單自己身上:掛在 React 的 onReset 要到 shadow root 才擋得住,那時我們的已經收到
    const stop = (e) => { if (window.__stopReset) e.stopPropagation() }
    form.current?.addEventListener('reset', stop)
  }, [root])
  window.__shadow = () => ({ form: form.current, radios: [...form.current.querySelectorAll('[role="radio"]')], input: form.current.querySelector('input:not([type="radio"])'), change: () => flushSync(() => setNext(true)) })
  return <div ref={host} data-shadow-ready={root ? '' : undefined}>{root && createPortal(<form ref={form}><Input aria-label="備註" defaultValue="預設" /><RadioGroup aria-label="方案" defaultValue={next ? 'b' : 'a'} onValueChange={told}><RadioGroupItem value="a" /><RadioGroupItem value="b" /><RadioGroupItem value="c" /></RadioGroup></form>, root)}</div>
}
// 一掛上就發通知的頁面,寫在 <Toaster> 前面(T-early);掛上的時間在這裡記,朗讀區寫字的時間由 observer 記
function EarlyPage() {
  const { how, toasts } = window.__early
  React.useLayoutEffect(() => { window.__earlyAt = performance.now(); window.__earlyTextAt = null }, []) // 比 <Toaster> 開始計時早
  React[how](() => {
    for (const { gone, ...options } of toasts) { const id = toast(options); if (gone) sonnerToast.dismiss(id) }
  }, [])
  return null
}
new MutationObserver((records) => {
  const written = records.filter((r) => r.target.dataset?.toastLiveRegion && r.addedNodes.length).length
  if (written) window.__earlyWrites += written
  if (written) window.__earlyTextAt ??= performance.now()
}).observe(document.body, { childList: true, subtree: true })

// 只有一個必填、送出後切唯讀的表單:沒給分不能送出 → 給分送出 → 跳 Toast、同一欄切唯讀、送出鈕收掉、焦點交給表單
function RatingForm() {
  const [submitted, setSubmitted] = React.useState(false)
  const formRef = React.useRef(null)
  React.useEffect(() => { if (submitted) formRef.current?.focus() }, [submitted])
  const form = useFormValidation({
    initialValues: { rating: 0 },
    soleRequiredField: { name: 'rating', emptyValue: 0 },
    validate: { rating: (v) => (v === 0 ? '請至少給 1 星' : undefined) },
    onSubmit: () => { setSubmitted(true); toast({ variant: 'success', title: '評分已送出' }) },
  })
  return (
    <form ref={formRef} tabIndex={submitted ? -1 : undefined} onSubmit={form.handleSubmit} className="focus-visible:outline-none" aria-label="為這次服務評分">
      <Field required invalid={!!form.errors.rating} mode={submitted ? 'readonly' : 'edit'}>
        <FieldLabel>整體滿意度</FieldLabel>
        <Rating {...form.getInputProps('rating')} />
        <FieldError>{form.errors.rating}</FieldError>
      </Field>
      {!submitted && <Button type="submit" variant="primary" disabled={form.submitDisabled}>送出評分</Button>}
    </form>
  )
}

function App({ mount, view }) {
  if (view.startsWith('form-reset-')) return <TooltipProvider><main data-mount={mount} data-view={view}><ResetForm kind={view.slice(11)} /><p>表單</p></main></TooltipProvider>
  if (view === 'shadow-reset') return <TooltipProvider><main data-mount={mount} data-view={view}><ShadowReset /></main></TooltipProvider>
  if (view === 'late-reset') return <TooltipProvider><main data-mount={mount} data-view={view}><LateReset /></main></TooltipProvider>
  if (view === 'early-toast') return <TooltipProvider><main data-mount={mount} data-view={view}><EarlyPage /><Toaster /><p>首頁</p></main></TooltipProvider>
  if (view === 'field-family') return <TooltipProvider><main data-mount={mount} data-view={view}><FieldFamily /></main></TooltipProvider>
  if (view === 'field-label') return <TooltipProvider><main data-mount={mount} data-view={view}><FieldLabelClicks /></main></TooltipProvider>
  if (view === 'field-own-id') return <TooltipProvider><main data-mount={mount} data-view={view}><FieldOwnIds /></main></TooltipProvider>
  if (view === 'field-group') return <TooltipProvider><main data-mount={mount} data-view={view}><FieldGroupPairs /></main></TooltipProvider>
  // 送出成功 → Toast:兩張專案表單直接掛 field.stories 的原始碼(自己帶 <Toaster />),評分用本閘自己的 RatingForm
  if (view === 'story-field') return <TooltipProvider><main data-mount={mount} data-view={view}>{FormValidation.render()}</main></TooltipProvider>
  if (view === 'rating-form') return <TooltipProvider><main data-mount={mount} data-view={view}><Toaster /><RatingForm /></main></TooltipProvider>
  // 分享名單的邀請欄(那一則的 Toaster 在 story 外層,這裡補一個)、「邀請成員」對話框、有並排面板的任務類型設定、分頁的專案設定對話框
  if (view === 'story-invite-row') return <TooltipProvider><main data-mount={mount} data-view={view}><Toaster /><RowRemovalFocusOpen.render /></main></TooltipProvider>
  if (view === 'story-invite-dialog') return <TooltipProvider><main data-mount={mount} data-view={view}>{InviteDialog.render()}</main></TooltipProvider>
  if (view === 'story-side-panel') return <TooltipProvider><main data-mount={mount} data-view={view}>{SidePanelInDialog.render()}</main></TooltipProvider>
  if (view === 'story-project-settings') return <TooltipProvider><main data-mount={mount} data-view={view}>{WithTabsInHeader.render()}</main></TooltipProvider>
  // 放在浮層裡、送出成功就關的三則(一次只掛一則:各自帶自己的 <Toaster />,兩則同時掛 = 兩個 Toaster、每則 Toast 畫兩次)
  if (view === 'story-dialog') return <TooltipProvider><main data-mount={mount} data-view={view}>{DialogWithForm.render()}</main></TooltipProvider>
  if (view === 'story-sheet-create') return <TooltipProvider><main data-mount={mount} data-view={view}>{CreateProjectRight.render()}</main></TooltipProvider>
  if (view === 'story-steps') return <TooltipProvider><main data-mount={mount} data-view={view}><StepsForm.render /></main></TooltipProvider>
  if (view === 'story-sheet-edit') return <TooltipProvider><main data-mount={mount} data-view={view}>{EditUserRight.render()}</main></TooltipProvider>
  return (
    <TooltipProvider>
    <main data-mount={mount} data-view={view}>
      <p data-blank>表單驗證契約 harness(R2d-later 按在這一行的空白處)</p>
      {/* R2d-drag 按住它往右拖:在所有表單上方,錯誤長出來推不到它;往右拖只經過這一行,不會把連結放進任何輸入框 */}
      <p><a href="#drag-help" data-drag-source>拖曳說明連結</a> <DetachOnDragLink /></p>
      <DemoForm label="專案設定" intent="update" initialValues={{ name: '產品路線圖', ownerEmail: 'pm@acme.com' }} />
      <DemoForm label="建立專案" intent="create" initialValues={{ name: '', ownerEmail: '' }} />
      <FooterSubmitPanel label="類型資訊" intent="update" initialValues={{ name: 'Bug' }} />
      <FooterSubmitPanel label="新增類型" intent="create" initialValues={{ name: '' }} />
      <AgreeForm label="條款 A" />
      <AgreeForm label="條款 B" />
      <DialogForm />
      <BusyFixture />
    </main>
    </TooltipProvider>
  )
}

const root = createRoot(document.getElementById('root'))
let mount = 0
// 每換一個畫面先收掉上一個畫面還開著的 toast:sonner 2.0.8 起新掛上的 Toaster 會重播仍開著的 toast(「Replay whatever is still active」),
// 重新掛載不再等於清空 —— 不收,上一列的 toast 會算進這一列(2026-12-03 BL-214 範圍內最新版實測:T-update / T-dialog / T-sheet 假紅)
window.__view = (view) => { sonnerToast.dismiss(); mount += 1; root.render(<App key={mount} mount={mount} view={view} />); return mount }
window.__remount = () => window.__view('forms')
window.__remount()
`
/** 這棵樹的 DS 樣式(只給量長相的那一段掛;其餘各列量行為,不掛) */
const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })

/** `--hook=`:只換 hook 檔的內容(其餘照 SOURCE_ROOT);突變:只動它負責的那一個檔。 */
function makeMutate(hookOverride, mutant) {
  const target = mutant && !mutant.harness ? resolve(dsSourceDir(SOURCE_ROOT), mutant.file ?? HOOK_FILE) : null
  let applied = false
  const mutate = (path, src) => {
    let out = src
    if (hookOverride && path === HOOK) out = readFileSync(hookOverride, 'utf8')
    if (mutant && path === target) { applied = true; out = mutant.apply(out) }
    return out
  }
  mutate.harness = mutant?.harness ? mutant.apply(HARNESS) : HARNESS
  if (mutant?.harness) applied = true
  mutate.assertApplied = () => { if (mutant && !applied) throw new InstrumentError(`${SELFTEST_STALE_MARKER} 突變目標 ${mutant.file ?? HOOK_FILE} 沒被打包進 harness —— 突變沒套上`) }
  return mutate
}
async function bundle(mutate) {
  return bundleDsHarness({ root: SOURCE_ROOT, harness: mutate?.harness ?? HARNESS, harnessName: 'form-validation-contract-harness.tsx', mutate })
}

// ─── 量具 ────────────────────────────────────────────────────────────────────
// 「一個 Field 放一組控件」輸入框後面那一個:[種類, 角色, 名稱在欄位標籤之後還接什麼]
const GROUP_SECONDS = [
  ['Input', 'textbox'], ['Textarea', 'textbox'], ['NumberInput', 'textbox'], ['LinkInput', 'textbox'], ['Select', 'combobox'], ['Combobox', 'combobox'],
  ['DatePicker', 'combobox'], ['TimePicker', 'combobox'], ['PeoplePicker', 'combobox'], ['Checkbox', 'checkbox'], ['Switch', 'switch'], ['FileUpload', 'button', ' 附上照片'],
  ['FileUploadDropzone', 'button', ' 把照片拖到這裡'],
]
/** 點標籤那一列的第一個控件(同 harness 的 FIRSTS) */
const LABEL_FIRSTS = ['Select', 'Combobox', 'PeoplePicker', 'DatePicker', 'DateRange', 'TimePicker', 'NumberInput', 'Checkbox', 'Switch', 'LinkValue']
const GROUP_ROLES = new Set(['textbox', 'combobox', 'checkbox', 'switch', 'button', 'radiogroup'])
const VIEWPORT = { width: 900, height: 700 }
const UPDATE = '專案設定'
const CREATE = '建立專案'
const formSel = (label) => `form[aria-label="${label}"]`
const inputSel = (label, name) => `${formSel(label)} input[name="${name}"]`

async function settle(page) {
  // 版面靜止的影格數用共用 helper 的預設(scripts/lib/launch-browser.mjs settleAfterInteraction,全庫同一個值)
  const r = await settleAfterInteraction(page, { capMs: WAIT_CAP_MS })
  if (!r.ok) throw new InstrumentError(`版面 ${WAIT_CAP_MS}ms 內等不到靜止(${describeUnsettled(r)})`)
}
async function focusStable(page) {
  const r = await waitForFocusStable(page, { frames: FOCUS_FRAMES, capMs: WAIT_CAP_MS })
  if (!r.ok) throw new InstrumentError(`焦點 ${WAIT_CAP_MS}ms 內一直在跳`)
}

async function remount(page) {
  const n = await page.evaluate(() => window.__remount())
  await page.waitForSelector(`main[data-mount="${n}"] ${formSel(CREATE)}`, { timeout: WAIT_CAP_MS })
    .catch(() => { throw new InstrumentError('harness 重新掛載後等不到表單') })
  await settle(page)
}
/** 切到某一則 story 的畫面(T 列);等它的表單掛上 */
async function view(page, name, readySelector) {
  const n = await page.evaluate((v) => window.__view(v), name)
  await page.waitForSelector(`main[data-mount="${n}"][data-view="${name}"] ${readySelector}`, { timeout: WAIT_CAP_MS })
    .catch(() => { throw new InstrumentError(`story 畫面 ${name} 等不到 ${readySelector}`) })
  await settle(page)
}
async function waitUntil(page, fn, label) {
  await page.waitForFunction(fn, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${WAIT_CAP_MS}ms 內等不到:${label}`) })
  await settle(page)
}

/**
 * 等「送出結果」出現,等不到**不是**儀器失效而是量到的結果:回傳有沒有看到(進判定的 detail),然後照樣等版面靜止再讀快照。
 * 用在 Toast 那三列 —— 「送出成功卻什麼回饋都沒有」正是那幾列要抓的產品缺陷(突變拿掉 toast() 就是這個形狀);
 * 量具看得到結果的證據另有:同一列的業務錯誤對照(alert 出現)與修改前的建置(表單內朗讀區文字出現)。
 */
async function waitForOutcome(page, fn) {
  const seen = await page.waitForFunction(fn, null, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
  await settle(page)
  return seen
}

/** 讀一張表的狀態:值 / aria-invalid / 錯誤文字 / 送出次數 / 送出鈕停用 / 焦點落點 */
async function snap(page, label) {
  const s = await page.evaluate((lbl) => {
    const form = document.querySelector(`form[aria-label="${lbl}"]`)
    if (!form) return null
    const field = (n) => {
      const input = form.querySelector(`input[name="${n}"]`)
      const alert = form.querySelector(`[data-error-for="${n}"]`)
      return input ? { value: input.value, invalid: input.getAttribute('aria-invalid') === 'true', alert: alert ? alert.textContent : null } : null
    }
    const ae = document.activeElement
    const active = ae instanceof HTMLInputElement ? `${ae.closest('form, section')?.getAttribute('aria-label')}/${ae.name}` : (ae?.tagName ?? 'none')
    return {
      name: field('name'),
      ownerEmail: field('ownerEmail'),
      submits: Number(form.dataset.submits),
      submitClicks: Number(form.dataset.submitClicks),
      resetClicks: Number(form.dataset.resetClicks),
      submitDisabled: form.querySelector('button[type="submit"]')?.disabled ?? null,
      active,
    }
  }, label)
  if (!s || !s.name || !s.ownerEmail) throw new InstrumentError(`找不到表單「${label}」或它的欄位`)
  return s
}

/** 焦點落在哪個區塊(form / section 的 aria-label)的哪個 name;錯誤訊息是否出現在指定區塊 */
async function focusAndAlert(page, container, name) {
  const s = await page.evaluate(({ container, name }) => {
    const box = document.querySelector(container)
    if (!box) return null
    const ae = document.activeElement
    return {
      active: ae instanceof HTMLInputElement ? `${ae.closest('form, section')?.getAttribute('aria-label')}/${ae.name}` : (ae?.tagName ?? 'none'),
      alert: box.querySelector(`[data-error-for="${name}"]`)?.textContent ?? null,
      clicks: box.dataset.clicks === undefined ? null : Number(box.dataset.clicks),
    }
  }, { container, name })
  if (!s) throw new InstrumentError(`找不到區塊 ${container}`)
  return s
}

const clean = (f) => !f.invalid && f.alert === null
const shows = (f, text) => f.invalid && f.alert === text

async function click(page, selector) { await page.click(selector); await settle(page) }
async function type(page, text) { await page.keyboard.type(text); await settle(page) }
async function press(page, key) { await page.keyboard.press(key); await settle(page) }
async function clearFocused(page) { await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace'); await settle(page) }

/** 元素上緣(版面位置);找不到 = 儀器失效 */
async function topOf(page, selector) {
  const box = await page.locator(selector).boundingBox()
  if (!box) throw new InstrumentError(`找不到 ${selector}`)
  return box.y
}

/** 真滑鼠、分開按下與放開(page.click 看不到兩者之間的事):移到目標中心 → 按下 → 等版面靜止(錯誤若在按著時長出來,
 *  就在這段)→ 放開 → 等版面與焦點靜止。回傳按著期間目標往下移了多少 px —— 移超過半個按鈕高,放開時就不在它上面了。 */
async function pressAndRelease(page, selector) {
  const box = await page.locator(selector).boundingBox()
  if (!box) throw new InstrumentError(`找不到要按的 ${selector}`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await settle(page)
  const shiftDuringPress = Math.round(((await topOf(page, selector)) - box.y) * 10) / 10
  await page.mouse.up()
  await settle(page)
  await focusStable(page)
  return shiftDuringPress
}

/** R2d-drag 的一段:Email 打 abc → 用滑鼠或筆(CDP pointerType 'pen')按住 selector 往右拖 200px 再放開 → 讀 Email →
 *  鍵盤回到 Email(element.focus(),不經指標)、改成仍不合法(規則 5 先清錯誤)、按 Tab → 再讀。
 *  儀器:必須真的是原生拖曳(dragstart 1 次),dragend 有沒有到 window 也要是這一段要量的樣子,否則量到的不是這件事。 */
async function dragThenTab(page, selector, how, dragendReachesWindow) {
  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  const box = await page.locator(selector).boundingBox()
  if (!box) throw new InstrumentError(`找不到 R2d-drag 的拖曳來源 ${selector}`)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.evaluate(() => window.__dragReset())
  if (how === 'mouse') {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 200, y, { steps: 10 })
    await page.mouse.up()
  } else {
    const cdp = await page.context().newCDPSession(page)
    try {
      const send = (type, px, buttons) => cdp.send('Input.dispatchMouseEvent',
        { type, x: px, y, button: (buttons > 0 || type === 'mouseReleased') ? 'left' : 'none', buttons, clickCount: 1, pointerType: how })
      await send('mouseMoved', x, 0)
      await send('mousePressed', x, 1)
      for (let i = 1; i <= 10; i += 1) await send('mouseMoved', x + 20 * i, 1)
      await send('mouseReleased', x + 200, 0)
    } finally {
      await cdp.detach()
    }
  }
  await settle(page)
  const drag = await page.evaluate(() => window.__drag)
  if (drag.dragstart !== 1 || (drag.dragend > 0) !== dragendReachesWindow) {
    throw new InstrumentError(`R2d-drag(${how} ${selector})量到的不是要量的拖曳:${JSON.stringify(drag)}(要 dragstart 1、dragend ${dragendReachesWindow ? '有' : '沒有'}到 window)`)
  }
  const afterDrop = (await snap(page, CREATE)).ownerEmail
  await page.focus(inputSel(CREATE, 'ownerEmail'))
  await clearFocused(page)
  await type(page, 'still-bad')
  const beforeTab = (await snap(page, CREATE)).ownerEmail
  await press(page, 'Tab')
  const afterTab = (await snap(page, CREATE)).ownerEmail
  return {
    ok: shows(afterDrop, 'Email 格式不正確') && clean(beforeTab) && shows(afterTab, 'Email 格式不正確'),
    drag, afterDrop: afterDrop.alert, beforeTab: beforeTab.alert, afterTab: afterTab.alert,
  }
}

// ═══ 控件自己給 id(G-own-id)═══
// 逐格真點約 16 秒,只在基準與改到 Field / Checkbox 的突變跑:其他突變動不到標籤指誰。它自己的突變(ownIdOnly)也只跑這一段
async function runOwnIdCheck(page, check) {
  const pair = (id) => page.locator(`[data-pair="${id}"]`)
  // 控件自己給 id:標籤指到誰、點了焦點在哪、念什麼
  await view(page, 'field-own-id', '[data-pair="id-gone-plain"]')
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-pair] input[type="file"]')) el.hidden = true; window.__ownStep() }); await settle(page)
  const cdpOwn = await page.context().newCDPSession(page); await cdpOwn.send('Accessibility.enable')
  const ownIds = [], focusedPlain = {} // 沒給 id 的同一格點標籤有沒有焦點(空的唯讀格、停用的本來就沒有):自己給 id 的要一樣
  for (const name of await page.evaluate(() => [...document.querySelectorAll('[data-pair]')].map((el) => el.dataset.pair).sort((a, b) => b.startsWith('id-none-') - a.startsWith('id-none-')))) {
    const before = await pair(name).evaluate((box) => {
      const label = box.querySelector('label'), target = document.getElementById(label.htmlFor), own = label.id.replace(/-label$/, '')
      return { target: label.htmlFor === own ? '' : label.htmlFor, want: box.dataset.want, inside: !!target && box.contains(target), ids: [...box.querySelectorAll('[id]')].map((el) => el.id) }
    })
    const group = name === 'id-group' // 群組不收 Field 的 id:標籤照舊指 Field 的 id,點了什麼都不勾
    await pair(name).locator('label').first().click({ force: true }); await focusStable(page) // 停用的標籤也要點
    const after = await pair(name).evaluate((box) => {
      const target = document.getElementById(box.querySelector('label').htmlFor), at = document.activeElement
      return { focused: !!target && (target === at || target.contains(at)), checked: box.querySelectorAll('[role="checkbox"][aria-checked="true"]').length, open: !!box.querySelector('[aria-expanded="true"]') }
    })
    const { root } = await cdpOwn.send('DOM.getDocument', { depth: 0 }), { nodeId } = await cdpOwn.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-pair="${name}"]` })
    const { nodes } = await cdpOwn.send('Accessibility.queryAXTree', { nodeId, role: 'textbox' }), unnamed = nodes.filter((n) => !n.ignored && !(n.name?.value ?? '').includes('證號')).length
    const right = before.target === before.want && new Set(before.ids).size === before.ids.length && !after.open && (group ? after.checked === 0 && !after.focused
      : before.inside && after.focused === (focusedPlain[name] ?? (name.startsWith('id-none-') ? after.focused : true)) && unnamed === (name === 'id-cell' ? 2 : 0))
    if (name.startsWith('id-none-')) focusedPlain[name.replace('none-', '')] = after.focused
    if (!right || (name.startsWith('id-none-edit') && !after.focused)) ownIds.push({ name, ...before, ...after, unnamed })
  }
  await cdpOwn.detach()
  check('G-own-id', 'contract', '控件自己給 id:標籤指畫面上的第一個控件、點了焦點到它、名稱都對;沒給的、寫了 htmlFor 的、勾選群組照舊;格子與浮層裡的搶不走', ownIds.length === 0, ownIds)
}

/** 跑完整張判定表,回傳 [{ id, kind, title, pass, detail }] */
// ═══ 只給預設值的欄位,表單重設就回到現在的預設值(BL-1248、BL-1250)═══
// 只在基準與它自己的突變(resetOnly)跑:其他突變動不到 use-form-reset.ts,跑了只是把每一片拖長;它自己的突變也只跑這一段
async function runResetChecks(page, check) {
  const FORM = '[data-reset-kind]'
  const resetValue = () => page.$eval(FORM, (form) => {
    const one = form.querySelector('[role="checkbox"], [role="switch"]')
    if (one) return one.getAttribute('aria-checked')
    const radios = [...form.querySelectorAll('[role="radio"]')]
    if (radios.length) return 'abc'[radios.findIndex((r) => r.getAttribute('aria-checked') === 'true')]
    return form.querySelector('[role="slider"]')?.getAttribute('aria-valuenow') ?? form.querySelector('input, textarea').value
  })
  /** 改成跟兩種預設都不同的值;勾選框只有兩種值 → 換一邊 */
  const editReset = async (kind, n) => {
    if (kind === 'Input' || kind === 'Textarea') { await click(page, `${FORM} input, ${FORM} textarea`); await clearFocused(page); await type(page, `改過的字${n}`) }
    else if (kind === 'Slider' || kind === 'Rating') { await page.focus(`${FORM} [role="slider"]`); await press(page, n === 1 ? 'End' : 'Home') }
    else if (kind === 'Select') { await click(page, `${FORM} [role="combobox"]`); await click(page, '[role="option"]:has-text("丙")') }
    else if (kind === 'RadioGroup' || kind === 'SegmentedControl') await click(page, `${FORM} [role="radio"] >> nth=2`)
    else await click(page, `${FORM} [role="checkbox"], ${FORM} [role="switch"]`)
  }
  const put = async (patch, reset = false) => { await page.evaluate(([p, r]) => window.__resetForm(p, r), [patch, reset]); await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)) })) }
  const FIRST = { Input: ['預設', '新預設'], Textarea: ['預設', '新預設'], Checkbox: ['false', 'true'], Switch: ['false', 'true'], Slider: ['20', '60'], Rating: ['1', '4'] }
  for (const kind of RESET_KINDS) {
    const [first, second] = FIRST[kind] ?? ['a', 'b']
    const wrong = []
    /** 重設,量完比對:值、通知使用端的那幾次(值有變才通知一次;Input、Textarea 照原生不通知) */
    const reset = async (label, want, { patch = {}, cancel = false, stop = false, look = true } = {}) => {
      const before = look ? await resetValue() : null
      await page.evaluate(([c, s]) => { window.__told = []; window.__cancelReset = c; window.__stopReset = s }, [cancel, stop])
      await put(patch, true)
      if (stop) await settle(page)
      await put({ mode: 'edit' })
      const got = await resetValue()
      const heard = (await page.evaluate(() => window.__told)).map((v) => v.trim()).join()
      const should = cancel || kind === 'Input' || kind === 'Textarea' || (look && before === want) ? '' : want
      if (got !== want || heard !== should) wrong.push({ label, before, got, want, heard, should })
    }
    await view(page, `form-reset-${kind}`, 'p')
    await editReset(kind, 1); await reset('改過 → 重設', first)
    await reset('沒改過 → 重設', first)
    await editReset(kind, 1); const kept = await resetValue(); await reset('重設被取消', kept, { cancel: true })
    await reset('重設被擋住往上傳', first, { stop: true })
    await editReset(kind, 1)
    await put({ mode: 'view' }); await reset('切回編輯的同一次更新裡重設', first, { patch: { mode: 'edit' }, look: false })
    await editReset(kind, 1); await put({ mode: 'view' }); await put({ mode: 'edit' }); await editReset(kind, 2); await reset('切過檢視再改 → 重設', first)
    await editReset(kind, 1); await put({ mode: 'view' }); await reset('檢視時重設', first, { look: false })
    await editReset(kind, 1); await reset('換預設值的同一次更新裡重設', second, { patch: { next: true } })
    await editReset(kind, 1); await reset('換過預設值再改 → 重設', second)
    await editReset(kind, 1); await reset('換過預設值、重設被擋住往上傳', second, { stop: true })
    await editReset(kind, 1); const still = await resetValue(); await reset('擋住往上傳又取消', still, { cancel: true, stop: true })
    if (kind !== 'Rating' && kind !== 'SegmentedControl') { // 這兩個不收 form
      await put({ outside: true }); await editReset(kind, 1); await reset('欄位放在表單外、用 form 指過去', second)
    }
    check(`F-reset-${kind}`, 'contract', `${kind} 只給預設值:改過、切過檢視、換過預設值之後重設(同一次更新裡送、被擋住往上傳、欄位放在表單外用 form 指過去都算)→ 回到現在的預設值、只通知那個值一次;沒改過不通知,重設被取消就不動`,
      wrong.length === 0, wrong)
  }
  await view(page, 'late-reset', 'button')
  const late = []
  for (const cancel of [false, true]) { await page.evaluate((c) => window.__resetLate(c), cancel); await settle(page); late.push((await page.evaluate(() => window.__late)).join('、')) }
  await page.evaluate(() => { window.__cancelReset = false })
  check('F-reset-late', 'contract', '重設被擋住往上傳時,等這一下跑完才到的回報也認得出是重設;同時的點擊、之後的回報不算', late[0] === '放回、回報 true、點擊 false、之後 false' && late[1] === '回報 true、點擊 false、之後 false', late)
  const shadow = []
  for (const stop of [false, true]) {
    await view(page, 'shadow-reset', '[data-shadow-ready]')
    await page.evaluate((s) => { window.__stopReset = s; const { radios, input, change } = window.__shadow(); change(); radios[2].click(); input.focus() }, stop)
    await clearFocused(page); await type(page, '改過的字'); await settle(page)
    const read = () => page.evaluate(() => { const { radios, input } = window.__shadow(); return `${input.value} ${'abc'[radios.findIndex((r) => r.getAttribute('aria-checked') === 'true')]}` })
    const before = await read()
    if (before !== '改過的字 c') throw new InstrumentError(`F-reset-shadow:改不動欄位(${before})`)
    await page.evaluate(() => { window.__told = []; window.__shadow().form.reset() }); await settle(page)
    shadow.push(`${stop ? '擋住' : '平常'}:${await read()},通知 ${(await page.evaluate(() => window.__told)).join('、')}`)
  }
  await page.evaluate(() => { window.__stopReset = false })
  check('F-reset-shadow', 'contract', '表單在 shadow root 裡:重設(平常、被擋住往上傳)→ 回到現在的預設值、只通知一次', shadow.join() === '平常:預設 b,通知 b,擋住:預設 b,通知 b', shadow)
}

async function runChecks(page, mutant) {
  const out = []
  const check = (id, kind, title, pass, detail) => out.push({ id, kind, title, pass: Boolean(pass), detail })
  if (!mutant || mutant.resetOnly) await runResetChecks(page, check)
  if (mutant?.resetOnly) return out
  if (mutant?.ownIdOnly) { await runOwnIdCheck(page, check); return out }

  // S1 —— 規則 2:打字後離開才驗、而且錯誤真的顯示出來。修正前的 hook 在這裡**從不顯示錯誤**:打字那一下 RHF
  // 把 errors 物件換成 store 那一份,之後 setError 原地改它,身分不變 → 快取永遠是空的(2026-10-01 實測)。
  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  await press(page, 'Tab')
  let c = await snap(page, CREATE)
  check('R2', 'contract', '規則 2:建立表單 Email 打 abc 後離開 → 出現「Email 格式不正確」,沒碰過的名稱不報錯',
    shows(c.ownerEmail, 'Email 格式不正確') && clean(c.name), c)

  // S1b —— 規則 2 × 滑鼠(待辦總帳 N67)。修好 N65 之後錯誤會顯示了,卻換來另一件事:打了不合法的值直接用滑鼠按下方的鈕,
  // mousedown 那一刻欄位 blur、錯誤長出來把鈕往下推,放開時已不在鈕上 → 這一下 click 落空。hook 把「按著指標時的 blur」
  // 延到按壓結束(click 已送出)才驗;鍵盤離開照舊當場驗。
  const SUBMIT = `${formSel(CREATE)} button[type="submit"]`
  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  const topBeforeTab = await topOf(page, SUBMIT)
  await press(page, 'Tab')
  const tabShift = Math.round(((await topOf(page, SUBMIT)) - topBeforeTab) * 10) / 10
  c = await snap(page, CREATE)
  check('R2d-tab', 'contract', '規則 2 × 鍵盤:Email 打 abc 後按 Tab → 錯誤當場出現、當場把送出鈕往下推(延後只給按著的指標)',
    shows(c.ownerEmail, 'Email 格式不正確') && clean(c.name) && tabShift > 0, { tabShift, ownerEmail: c.ownerEmail, name: c.name })

  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  let shift = await pressAndRelease(page, SUBMIT)
  c = await snap(page, CREATE)
  check('R2d-submit', 'contract', '規則 2 × 滑鼠:Email 打 abc 後直接用滑鼠按「送出」→ 這一下落在送出鈕上、送出全驗(兩欄都報錯)、焦點落在這張表的名稱',
    c.submitClicks === 1 && shows(c.name, '專案名稱必填') && shows(c.ownerEmail, 'Email 格式不正確') && c.active === `${CREATE}/name`,
    { shiftDuringPress: shift, submitClicks: c.submitClicks, name: c.name, ownerEmail: c.ownerEmail, active: c.active })

  // 觸控點一下:touch 的 pointerdown / pointerup 先發完,焦點在之後補發的 mousedown 才移動、接著 mouseup / click
  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  const tapTarget = await page.locator(SUBMIT).boundingBox()
  if (!tapTarget) throw new InstrumentError(`找不到要點的 ${SUBMIT}`)
  await page.touchscreen.tap(tapTarget.x + tapTarget.width / 2, tapTarget.y + tapTarget.height / 2)
  await settle(page)
  await focusStable(page)
  c = await snap(page, CREATE)
  check('R2d-touch', 'contract', '規則 2 × 觸控:Email 打 abc 後直接點一下「送出」→ 這一下落在送出鈕上、送出全驗(兩欄都報錯)、焦點落在這張表的名稱',
    c.submitClicks === 1 && shows(c.name, '專案名稱必填') && shows(c.ownerEmail, 'Email 格式不正確') && c.active === `${CREATE}/name`,
    { submitClicks: c.submitClicks, name: c.name, ownerEmail: c.ownerEmail, active: c.active })

  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  shift = await pressAndRelease(page, `${formSel(CREATE)} [data-reset]`)
  c = await snap(page, CREATE)
  check('R2d-cancel', 'contract', '規則 2 × 滑鼠:Email 打 abc 後直接按下方的「重設」(取消類)→ 這一下落在它上面、兩欄清空,延後的驗證沒有在清空的表單上補報錯',
    c.resetClicks === 1 && c.name.value === '' && c.ownerEmail.value === '' && clean(c.name) && clean(c.ownerEmail),
    { shiftDuringPress: shift, resetClicks: c.resetClicks, name: c.name, ownerEmail: c.ownerEmail })

  // WM 的版本(N67):沒有 <form> 的對話框開啟時焦點在第一欄,沒打字直接按 footer 的「建立」—— 離開那一下「必填」長出來
  await remount(page)
  await click(page, 'section[aria-label="新增類型"] input[name="name"]')
  shift = await pressAndRelease(page, 'section[aria-label="新增類型"] [data-footer-submit]')
  let p = await focusAndAlert(page, 'section[aria-label="新增類型"]', 'name')
  check('R2d-footer', 'contract', '規則 2 × 滑鼠(沒有 <form>、footer 按鈕):「新增類型」名稱沒填就按「建立」→ 這一下落在建立鈕上、它自己的錯誤出現、焦點落在它自己的名稱',
    p.clicks === 1 && p.alert === '專案名稱必填' && p.active === '新增類型/name', { shiftDuringPress: shift, ...p })

  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  await pressAndRelease(page, '[data-blank]')
  c = await snap(page, CREATE)
  check('R2d-later', 'contract', '規則 2 × 滑鼠:Email 打 abc 後按在空白處 → 放開後錯誤照樣出現(延後不是丟掉)',
    shows(c.ownerEmail, 'Email 格式不正確') && clean(c.name), { ownerEmail: c.ownerEmail, active: c.active })

  await remount(page)
  await click(page, inputSel(CREATE, 'ownerEmail'))
  await type(page, 'abc')
  await pressAndRelease(page, `${formSel(CREATE)} [data-clear-for="ownerEmail"]`)
  c = await snap(page, CREATE)
  check('R1-refocus', 'contract', '規則 1:Email 打 abc 後按旁邊的「清除」(清空並把焦點放回 Email)→ 焦點在 Email 裡時不報錯',
    c.ownerEmail.value === '' && clean(c.ownerEmail) && c.active === `${CREATE}/ownerEmail`, { ownerEmail: c.ownerEmail, active: c.active })

  // S1c —— 規則 2 × 原生拖曳(2026-10-01 驗證抓到,待辦總帳 N67):按住連結 / 圖片拖一段再放開是原生拖曳,Chromium 送
  // dragstart → pointercancel → dragend,**沒有 mouseup、沒有 click**。只放掉 pointer 的 hook 把 mousedown 留下的「按著」
  // 卡住:這一格一直不驗,之後鍵盤離開(Tab)也全被延後,直到下一次滑鼠點擊。連結都在表單上方,錯誤長出來推不到它們 ——
  // 這一列只量「按壓有沒有結束」。三段:滑鼠 / 筆(取消的是 mouse#1)/ 筆拖一個拖曳開始就離開頁面的連結(dragend 到不了)。
  const dragParts = {
    mouse: await dragThenTab(page, '[data-drag-source]', 'mouse', true),
    pen: await dragThenTab(page, '[data-drag-source]', 'pen', true),
    penSourceRemoved: await dragThenTab(page, '[data-drag-detach]', 'pen', false),
  }
  check('R2d-drag', 'contract', '規則 2 × 原生拖曳:Email 打 abc 後按住上方連結拖一段再放開 → 放開後錯誤出現;接著鍵盤回到 Email 改成仍不合法、按 Tab → 錯誤當場出現(「按著」沒有卡住;滑鼠 / 筆 / 來源被移出頁面三段)',
    Object.values(dragParts).every((d) => d.ok), dragParts)

  // S2 —— 建立表單(DOM 第二張)空白送出 → 全驗 + 焦點;接著逐欄修正到送出成功
  await remount(page)
  await click(page, `${formSel(CREATE)} button[type="submit"]`)
  await focusStable(page)
  c = await snap(page, CREATE)
  check('C2', 'control', '空白送出全驗:兩欄都出現錯誤、onSubmit 沒被呼叫',
    shows(c.name, '專案名稱必填') && shows(c.ownerEmail, 'Email 格式不正確') && c.submits === 0, c)
  check('R8', 'contract', '規則 8:焦點落在被送出的「建立專案」表的第一個錯誤欄位(不是前面那張表的同名欄位)',
    c.active === `${CREATE}/name`, c.active)

  await click(page, inputSel(CREATE, 'name'))
  await type(page, 'Checkout revamp')
  c = await snap(page, CREATE)
  check('R5', 'contract', '規則 5:已出錯的名稱一開始編輯,錯誤立刻消失(還沒離開)', clean(c.name), c.name)
  check('C5', 'control', '規則 5 另一面:只清被編輯的那欄,Email 的錯誤還在', shows(c.ownerEmail, 'Email 格式不正確'), c.ownerEmail)

  await press(page, 'Tab') // 離開名稱 → 焦點到 Email
  c = await snap(page, CREATE)
  check('R6', 'contract', '規則 6:名稱改成合法再離開 → 不再報錯', clean(c.name), c.name)

  await type(page, 'abc')
  await press(page, 'Tab')
  c = await snap(page, CREATE)
  check('C6', 'control', '規則 6 另一面:Email 改成仍不合法再離開 → 錯誤回來', shows(c.ownerEmail, 'Email 格式不正確'), c.ownerEmail)

  await click(page, inputSel(CREATE, 'ownerEmail'))
  await clearFocused(page)
  await type(page, 'pm@acme.com')
  await press(page, 'Tab')
  await click(page, `${formSel(CREATE)} button[type="submit"]`)
  c = await snap(page, CREATE)
  check('R7', 'contract', '規則 7:全部改對後送出 → onSubmit 跑一次,整張表沒有殘留錯誤',
    c.submits === 1 && clean(c.name) && clean(c.ownerEmail), c)

  // S3 —— 更新表單改名後按 Escape → 回原值、回到沒改過(送出鈕再度停用)
  await remount(page)
  await click(page, inputSel(UPDATE, 'name'))
  await press(page, 'End')
  await type(page, ' v2')
  let u = await snap(page, UPDATE)
  if (u.name.value !== '產品路線圖 v2' || u.submitDisabled !== false) throw new InstrumentError(`更新表單打字後狀態不對,無法量 Escape:${JSON.stringify(u.name)} submitDisabled=${u.submitDisabled}`)
  await press(page, 'Escape')
  u = await snap(page, UPDATE)
  check('R4a', 'contract', '規則 4:更新表單改名後按 Escape → 回到「產品路線圖」、送出鈕再度停用(沒改過)、不報錯',
    u.name.value === '產品路線圖' && u.submitDisabled === true && clean(u.name), u)

  // S4 —— 建立表單空白送出後,在出過錯的名稱打字再按 Escape → 值回空、不驗證、不留錯誤
  await remount(page)
  await click(page, `${formSel(CREATE)} button[type="submit"]`)
  await click(page, inputSel(CREATE, 'name'))
  await type(page, 'a')
  await press(page, 'Escape')
  await focusStable(page)
  c = await snap(page, CREATE)
  check('R4b-value', 'contract', '規則 4:出過錯的名稱打字後按 Escape → 值回到初始的空白', c.name.value === '', c.name)
  check('R4b-error', 'contract', '規則 4:Escape 不觸發驗證,焦點還在欄位裡時沒有錯誤留著',
    clean(c.name) && c.active === `${CREATE}/name`, { name: c.name, active: c.active })

  // S5 —— 對照:更新表單(DOM 第一張)清空名稱、Tab 到 Email 後按 Enter 送出(規則 3)→ 焦點從 Email 搬回自己的名稱
  // (量具看得到焦點真的搬家)。用鍵盤送出:這一列只量焦點搬家;滑鼠按送出鈕那條路(錯誤長出來會不會把這一下 click
  // 推掉)是 R2d-submit / R2d-footer 的事。
  await remount(page)
  await click(page, inputSel(UPDATE, 'name'))
  await clearFocused(page)
  await press(page, 'Tab')
  await press(page, 'Enter')
  await focusStable(page)
  u = await snap(page, UPDATE)
  check('C3', 'control', '規則 8 對照:更新表單清空名稱、在 Email 按 Enter 送出 → 焦點從 Email 搬回它自己的名稱',
    u.active === `${UPDATE}/name`, u.active)

  // S5b —— 規則 8,沒有 <form>、footer 按鈕不帶 event(WM 的寫法):「新增類型」空白建立 → 焦點落在它自己的類型名稱。
  // DOM 前面有三個同名 name(兩張表 + 「類型資訊」);只以 <form> 界定的 hook 在這裡沒有範圍可用,會退回整頁第一個。
  await remount(page)
  await click(page, 'section[aria-label="新增類型"] [data-footer-submit]')
  await focusStable(page)
  p = await focusAndAlert(page, 'section[aria-label="新增類型"]', 'name')
  check('C8b', 'control', '沒有 <form> 的「新增類型」空白建立 → 它自己的錯誤真的出現(點擊有送到 handleSubmit)', p.alert === '專案名稱必填', p)
  check('R8b', 'contract', '規則 8:沒有 <form>、footer 按鈕不帶 event → 焦點落在「新增類型」自己的名稱,不是 DOM 前面的同名欄位',
    p.active === '新增類型/name', p.active)

  // S5c —— 規則 8,沒走 getInputProps 的勾選框:「條款 B」沒勾就送出 → 焦點落在它自己的勾選框,不是「條款 A」的
  await remount(page)
  await click(page, 'form[aria-label="條款 B"] button[type="submit"]')
  await focusStable(page)
  p = await focusAndAlert(page, 'form[aria-label="條款 B"]', 'agree')
  check('C8c', 'control', '「條款 B」沒勾就送出 → 它自己的錯誤真的出現(點擊有送到 handleSubmit)', p.alert === '請勾選同意條款', p)
  check('R8c', 'contract', '規則 8:沒有歸屬標記的勾選框 → 焦點落在被送出的「條款 B」的勾選框,不是 DOM 前面「條款 A」的',
    p.active === '條款 B/agree', p.active)

  // S6 —— 對照:reset() 清空值與錯誤(WM 的取消 / 重設鈕走這條)
  await remount(page)
  await click(page, `${formSel(CREATE)} button[type="submit"]`)
  await click(page, `${formSel(CREATE)} [data-reset]`)
  c = await snap(page, CREATE)
  check('C9', 'control', 'reset():空白送出出錯後按重設 → 值與錯誤全部清空',
    c.name.value === '' && c.ownerEmail.value === '' && clean(c.name) && clean(c.ownerEmail), c)

  // ═══ 欄位自己的值與錯誤(2026-12-22)═══
  await view(page, 'field-family', 'form[aria-label="專案代號"]')
  const STALE = 'form[aria-label="專案代號"]'
  const staleSnap = () => page.evaluate((sel) => {
    const f = document.querySelector(sel)
    return { submits: Number(f.dataset.submits), code: f.querySelector('[data-error-for="code"]')?.textContent ?? null, invalid: f.querySelector('input[name="code"]').getAttribute('aria-invalid') === 'true' }
  }, STALE)
  await click(page, `${STALE} button[type="submit"]`)
  const staleFirst = await staleSnap()
  if (staleFirst.submits !== 1 || !staleFirst.code) throw new InstrumentError(`業務錯誤沒有出現,量不到它清不清得掉:${JSON.stringify(staleFirst)}`)
  await click(page, `${STALE} input[name="name"]`); await type(page, ' v2')
  await click(page, `${STALE} button[type="submit"]`)
  const staleSecond = await staleSnap()
  check('R8-stale', 'contract', '規則 8:業務錯誤掛在代號上 → 只改名稱再送出成功 → 代號的錯誤不留著',
    staleSecond.submits === 2 && staleSecond.code === null && !staleSecond.invalid, { staleFirst, staleSecond })

  const LOCKED = 'form[aria-label="匯入的專案"]'
  const submitLocked = async () => {
    await click(page, `${LOCKED} button[type="submit"]`)
    return page.evaluate((sel) => { const f = document.querySelector(sel); return { submits: Number(f.dataset.submits), errors: f.querySelector('output').textContent } }, LOCKED)
  }
  const lockedSubmit = await submitLocked()
  await page.evaluate(() => window.__unlock()); await settle(page)
  const unlockedSubmit = await submitLocked()
  check('R7-locked', 'contract', '規則 7:停用、唯讀的欄位不擋送出(字數超過上限、鎖著的必填沒有值)→ 送出一次、沒有錯誤;解鎖後同一張表三欄都報錯',
    lockedSubmit.submits === 1 && lockedSubmit.errors === '' && unlockedSubmit.submits === 1 && unlockedSubmit.errors === 'code,note,owner', { lockedSubmit, unlockedSubmit })

  // 每次都從「有值」起手:全選後整段換成 text(insertText = 一次 input 事件),回這一下送出的值
  const typePrice = async (text) => {
    await click(page, 'input[aria-label="單價"]')
    await page.keyboard.press('ControlOrMeta+A')
    await page.evaluate(() => { window.__prices = [] })
    await page.keyboard.insertText(text); await settle(page)
    const typed = await page.evaluate(() => ({ sent: window.__prices, shown: document.querySelector('input[aria-label="單價"]').value }))
    if (typed.shown !== text) throw new InstrumentError(`單價欄沒有收到「${text}」:${JSON.stringify(typed)}`)
    return typed
  }
  const twelve = await typePrice('12')
  check('CN', 'control', 'NumberInput 打 12 → onChange(12)', twelve.sent.join() === '12', twelve)
  const infinite = [await typePrice('Infinity'), await typePrice('1e999')]
  check('N-finite', 'contract', 'NumberInput 打 Infinity / 1e999 → 不是有限的數,不呼叫 onChange', infinite.every((r) => r.sent.length === 0), infinite)
  const blank = await typePrice(' ')
  check('N-blank', 'contract', 'NumberInput 全選按空白 → onChange(null),不是 0', blank.sent.join() === 'null', blank)
  const grouped = []
  for (const [locale, text, want] of [
    [undefined, '1,234', '1234'], [undefined, '-1,234.5', '-1234.5'], [undefined, ',', ''], [undefined, '-,', ''], [undefined, '1.234,5', ''],
    [undefined, '－１，２３４．５', '-1234.5'], [undefined, '1。5', '1.5'], [undefined, '－', 'null'], [undefined, '5²', ''],
    ['de-DE', '1.5', '1.5'], ['de-DE', '1.234.567', ''], ['fr-FR', '1 234', '1234'],
  ]) {
    await page.evaluate((l) => window.__setPriceLocale(l), locale); await settle(page)
    const { sent } = await typePrice(text)
    if (sent.join() !== want) grouped.push(`${locale ?? '預設'}「${text}」送出「${sent.join()}」,要「${want}」`)
  }
  await page.evaluate(() => window.__setPriceLocale(undefined)); await settle(page)
  for (const text of ['1,234', '１２３４']) {
    await page.evaluate(() => { window.__prices = [] }); await click(page, 'input[aria-label="單價"]')
    await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type(text); await click(page, '[data-elsewhere]'); await settle(page)
    const left = await page.evaluate(() => ({ last: window.__prices.at(-1), shown: document.querySelector('input[aria-label="單價"]').value }))
    if (left.last !== '1234' || left.shown !== '1234') grouped.push(`逐字打「${text}」離開:${JSON.stringify(left)}`)
  }
  check('N-grouped', 'contract', 'NumberInput 打或貼帶千分位、全形的數字 → 照這個語系讀(1,234 → 1234),讀不懂的不送', grouped.length === 0, grouped)

  const empties = await page.evaluate(() => [...document.querySelectorAll('[data-empty-price]')].map((el) => [el.dataset.emptyPrice, el.innerText.trim()]))
  const zero = { $: '$0', '%': '0%', 沒有單位: '0' }
  const wrongEmpties = empties.filter(([key, shown]) => shown !== (key.includes(' 0 ') ? zero[key.split(' ')[2]] : '-')).map(([key, shown]) => `${key}:「${shown}」`)
  if (empties.length !== 36) throw new InstrumentError(`沒有值的數字欄量到 ${empties.length} 格,應該 36`)
  check('N-empty', 'contract', 'NumberInput 沒有值(null / undefined / 空字串)→ 檢視、唯讀、停用都是「-」,不剩單位;0 照樣畫', wrongEmpties.length === 0, wrongEmpties)

  const linkSnap = (label) => page.evaluate((lbl) => {
    const box = document.querySelector(`section[aria-label="${lbl}"]`)
    const input = box.querySelector('input')
    const ae = document.activeElement
    return { input: input?.value ?? null, invalid: input?.getAttribute('aria-invalid') === 'true', alert: box.querySelector('[role="alert"]')?.textContent ?? null,
      href: box.querySelector('a')?.getAttribute('href') ?? null, active: ae === document.body ? 'BODY' : (ae?.getAttribute('aria-label') ?? ae?.tagName) }
  }, label)
  // 打錯後先要看得到錯誤,才談得上清不清得掉;按別處離開時,錯誤是這一下按完才顯示(link-input.spec.md「驗證」、lib/press-settle.ts),沒出現 = 這一列紅
  const wrong = (s) => s.invalid && !!s.alert
  const settled = (s, url) => s.href === url && s.input === null && s.alert === null
  await click(page, 'input[aria-label="文件連結"]'); await type(page, 'foo bar'); await click(page, '[data-elsewhere]')
  const emptyWrong = await linkSnap('文件')
  await page.evaluate(() => window.__setDoc('https://ok.com')); await settle(page)
  const fromEmpty = await linkSnap('文件')
  await click(page, 'section[aria-label="官網"] button[aria-label="編輯連結"]'); await focusStable(page)
  await clearFocused(page); await type(page, 'foo bar'); await click(page, '[data-elsewhere]')
  const editingWrong = await linkSnap('官網')
  await page.evaluate(() => window.__setSite('https://new.acme.com')); await settle(page)
  const fromEditing = await linkSnap('官網')
  await page.evaluate(() => window.__setDoc('')); await settle(page)
  await click(page, 'input[aria-label="文件連結"]'); await type(page, 'foo bar'); await press(page, 'Enter')
  const focusedWrong = await linkSnap('文件')
  await page.evaluate(() => window.__setDoc('https://ok.com')); await settle(page); await focusStable(page)
  const whileFocused = await linkSnap('文件')
  check('L-external', 'contract', 'LinkInput 打錯(按別處離開 / 按 Enter)→ 紅框與說明出現;使用端換成合法網址 → 消失、回連結狀態(空欄位打錯 / 按鉛筆改錯);焦點還在輸入框時換 → 焦點在鉛筆,不掉到 body',
    [emptyWrong, editingWrong, focusedWrong].every(wrong)
      && settled(fromEmpty, 'https://ok.com') && settled(fromEditing, 'https://new.acme.com') && settled(whileFocused, 'https://ok.com') && whileFocused.active === '編輯連結',
    { emptyWrong, fromEmpty, editingWrong, fromEditing, focusedWrong, whileFocused })

  const late = {}
  for (const [how, leave] of [['點別處', () => click(page, '[data-elsewhere]')], ['Tab', () => press(page, 'Tab')], ['Enter 再 Tab', async () => { await press(page, 'Enter'); await press(page, 'Tab') }]]) {
    await page.evaluate(() => window.__saveLate('')); await settle(page)
    await click(page, 'input[aria-label="規格連結"]'); await type(page, 'acme.com/spec'); await leave(); await settle(page)
    const waiting = { ...(await linkSnap('規格')), sent: await page.evaluate(() => [...window.__lateSent]) }
    await page.evaluate(() => window.__saveLate('https://acme.com/spec')); await settle(page)
    late[how] = { waiting, saved: await linkSnap('規格') }
  }
  check('L-late', 'contract', 'LinkInput 空欄打了網址離開(點別處 / Tab / Enter),產品還沒換值 → 打的字留著、沒有紅框;換了值才變連結',
    Object.values(late).every(({ waiting: w, saved }) => w.input === 'acme.com/spec' && !w.invalid && w.sent.length > 0 && w.sent.every((v) => v === 'https://acme.com/spec') && settled(saved, 'https://acme.com/spec')), late)

  // ═══ 一個 Field 放一組控件(field.spec.md 同名段)═══
  await view(page, 'field-group', '[data-pair="cell"]')
  const pair = (id) => page.locator(`[data-pair="${id}"]`)
  // harness 不載 DS 樣式:上傳用的檔案輸入框靠 class 藏起來,這裡補原生 hidden,跟真畫面一樣不進無障礙樹
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-pair] input[type="file"]')) el.hidden = true })
  // 名稱讀瀏覽器算好的無障礙樹(CDP),不自己重算
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Accessibility.enable')
  const spokenNames = async (id) => {
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-pair="${id}"]` })
    const { nodes } = await cdp.send('Accessibility.queryAXTree', { nodeId })
    return nodes.filter((n) => !n.ignored && GROUP_ROLES.has(n.role?.value)).map((n) => `${n.role.value}:${n.name?.value ?? ''}`)
  }
  const labelTarget = async (id) => {
    await pair(id).locator('label').click(); await focusStable(page)
    return pair(id).evaluate((box) => [...box.querySelectorAll('input, textarea, button, [role]')].indexOf(document.activeElement))
  }
  const duplicateIds = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[data-pair] [id]')].map((el) => el.id)
    return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
  })
  const seconds = []
  for (const [kind, role, own = ''] of GROUP_SECONDS) {
    const names = await spokenNames(kind)
    const want = [`textbox:證號 ${kind}`, `${role}:證號 ${kind}${own}`]
    const focused = await labelTarget(kind)
    if (names.join('|') !== want.join('|') || focused !== 0) seconds.push({ kind, names, want, focused })
  }
  // 唯讀 / 停用自己畫外框的控件(人員選擇器)另走一條路:排在輸入框前後各驗一次;標籤指得到東西、有角色的都有名字
  for (const mode of ['readonly', 'disabled']) for (const [kind] of GROUP_SECONDS) for (const side of ['after', 'before']) {
    const id = [mode, kind, side].join('-'), names = await spokenNames(id)
    const labelled = await pair(id).evaluate((box) => !!document.getElementById(box.querySelector('label').htmlFor))
    if (!labelled || !names.some((n) => n.startsWith('textbox:')) || !names.every((n) => n.includes(`:證號 ${kind}`))) seconds.push({ id, names, labelled })
  }
  check('G-one-id', 'contract', `輸入框跟 ${GROUP_SECONDS.length} 種控件放同一格(編輯、唯讀、停用):沒有重複的 id、名稱都對、點標籤到第一個`,
    duplicateIds.length === 0 && seconds.length === 0, { duplicateIds, seconds })
  const ownNames = await spokenNames('own-name')
  check('G-own-name', 'contract', '自帶 aria-label 的控件用自己的名稱,不被欄位標籤蓋掉',
    ownNames.join('|') === 'combobox:國碼|textbox:電話號碼|combobox:可聯絡日期|combobox:可聯絡時間', ownNames)
  const ownLabels = []
  for (const [kind, role] of GROUP_SECONDS.slice(0, 4).concat([['Checkbox', 'checkbox'], ['Switch', 'switch']])) {
    const names = await spokenNames(`own-label-${kind}`)
    const want = ['textbox:聯絡方式', `${role}:分機 ${kind}`, `${role}:備用 ${kind}`, `${role}:聯絡方式`]
    if (names.join('|') !== want.join('|')) ownLabels.push({ kind, names, want })
  }
  check('G-own-label', 'contract', '原生控件有自己的原生標籤(指到它、包住它)→ 念自己的;沒有的照接欄位標籤', ownLabels.length === 0, ownLabels)
  const cell = await page.evaluate(() => {
    const id = (sel) => document.querySelector(`[data-pair="cell"] ${sel}`).id
    return { label: document.querySelector('[data-pair="cell"] label').htmlFor, cell: id('[data-cell]'), after: id('[data-after-table]') }
  })
  const cellNames = await spokenNames('cell')
  check('G-cell', 'contract', '表格格子裡的控件不拿 Field 的 id、輸入框不接欄位標籤;格子後面的輸入框才是第一個',
    cell.cell === '' && cell.after === cell.label && cellNames.join('|') === 'textbox:|textbox:明細', { cell, cellNames })
  await page.evaluate(() => window.__dropFirst()); await settle(page)
  const takeover = await page.evaluate(() => ({ label: document.querySelector('[data-pair="takeover"] label').htmlFor, second: document.querySelector('[data-second]').id }))
  check('G-takeover', 'contract', '第一個控件卸載 → 第二個接手 Field 的 id', takeover.second === takeover.label, takeover)
  // 分開觸發:跟 __moveFirst 一起的話 Field 會跟著重繪,量不到
  for (const step of ['__moveFirst', '__innerSwap', '__showMiddle', '__hideFirst']) { await page.evaluate((s) => window[s](), step); await settle(page) }
  const firsts = []
  for (const id of ['first-late', 'first-remount', 'first-swap', 'first-inner-swap', 'first-inner-gone']) {
    const got = await pair(id).evaluate((box) => {
      const ids = [...box.querySelectorAll('[id]')].map((el) => el.id), first = box.querySelector('input, [role="combobox"]').id
      return { label: box.querySelector('label').htmlFor, first, ids, repeated: ids.some((one, i) => ids.indexOf(one) !== i) }
    })
    const focused = await labelTarget(id)
    if (got.first !== got.label || got.repeated || focused !== 0) firsts.push({ id, ...got, focused })
  }
  check('G-first', 'contract', '前面的控件後來才出現 / 第一個重掛 / 兩個換位置 / 第一個自己收掉 → Field 的 id 在畫面上的第一個、沒有重複,點標籤焦點到它', firsts.length === 0, firsts)
  await pair('popups').scrollIntoViewIfNeeded() // 觸發鈕捲在畫面外時,浮層會被藏起來(visibility),讀不到名稱
  await page.evaluate(() => window.__openPopups()); await settle(page)
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-pair] input[type="file"]')) el.hidden = true })
  const popups = [], wantPopup = ['button:附上照片', 'combobox:負責單位', 'radiogroup:', 'switch:', 'textbox:搜尋單位']
  for (const id of ['popover', 'hover-card']) {
    const names = (await spokenNames(id)).sort()
    const taken = await pair(id).evaluate((box, label) => !!box.querySelector('#' + CSS.escape(label)), await pair('popups').locator('label').getAttribute('for'))
    if (names.join('|') !== wantPopup.join('|') || taken) popups.push({ id, names, taken })
  }
  check('G-popup', 'contract', '從 Field 裡打開的浮層:輸入框念提示字、開關與分段不接欄位標籤、上傳念自己的字、沒命名的下拉念欄位標籤;Field 的 id 留在自己的輸入框', popups.length === 0, popups)
  await cdp.detach()
  // 說明:控件指到的每個 id 都要在畫面上、只有一個;念的順序 = 畫面上的順序(計數那一格不比字)
  const described = (kind) => pair(`described-${kind}`).evaluate((box) => (box.querySelector('input').getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)
    .map((id) => { const hit = document.querySelectorAll(`[id="${id}"]`); return hit.length !== 1 ? `${hit.length} 個 ${id}` : hit[0].matches('p') ? hit[0].textContent : '計數' }).join('|'))
  const wants = { none: '', direct: '甲', wrapped: '甲', beside: '甲', 'own-id': '甲', 'two-direct': '甲|乙', 'two-wrapped': '甲|乙', mixed: '甲|乙|丙', count: '甲|計數', late: '' }
  const hints = {}
  for (const kind of Object.keys(wants)) hints[kind] = await described(kind)
  await click(page, '[data-pair="described-late"] input'); await type(page, 'abc')
  await page.evaluate(() => window.__showHint(true)); await settle(page)
  const shown = await described('late')
  await page.evaluate(() => window.__showHint(false)); await settle(page)
  const lateHint = { shown, hidden: await described('late'), typed: await pair('described-late').locator('input').inputValue() }
  const first = await page.evaluate(() => window.__firstDescribed())
  check('G-description', 'contract', '說明直接放、包在小元件或 div 裡、兩段、自己給 id → 控件指到的都在畫面上、照先後;第一次畫出來就接好;後來出現 / 收掉跟著變,字還在',
    Object.entries(wants).every(([kind, want]) => hints[kind] === want) && lateHint.shown === '甲' && lateHint.hidden === '' && lateHint.typed === 'abc' && first === '甲', { hints, lateHint, first })

  if (!mutant || /^components\/(Field|Checkbox)\//.test(mutant.file)) await runOwnIdCheck(page, check)

  // ═══ 點標籤,焦點到第一個控件(field.spec.md 同名段)═══
  await view(page, 'field-label', '[data-label="prevented"]')
  const clickLabel = async (id) => {
    // 先按一下鍵盤:剛用過鍵盤時,瀏覽器把程式給的焦點也判成 :focus-visible —— 框與提示要靠指標焦點記號擋,沒有這一步量不到
    await page.keyboard.press('Tab')
    await page.evaluate(() => document.activeElement?.blur?.())
    // 真滑鼠點座標:停用欄位的標籤帶 aria-disabled,locator.click() 會一直等它變可用
    const text = page.locator(`[data-label="${id}"] label`)
    await text.scrollIntoViewIfNeeded()
    const at = await text.boundingBox()
    if (!at) throw new InstrumentError(`點標籤:量不到 ${id} 的標籤`)
    await page.mouse.click(at.x + 4, at.y + at.height / 2); await settle(page); await focusStable(page)
    return page.evaluate((key) => {
      const box = document.querySelector(`[data-label="${key}"]`), control = document.getElementById(box.querySelector('label').htmlFor), at = document.activeElement
      return {
        on: at === document.body ? 'body' : at === control ? 'control' : control?.contains(at) && at === control.querySelector('button, input') ? 'first-inside' : `別處 ${at.tagName}`,
        open: document.querySelectorAll('[aria-expanded="true"], [role="tooltip"]').length, pointer: at.hasAttribute('data-pointer-focus'),
        checked: control?.getAttribute('aria-checked') ?? null,
      }
    }, id)
  }
  // 停用的不收焦點;唯讀的人員選擇器與連結,`id` 掛的外框不收焦點、裡面也沒有按鈕或輸入框
  const labelWant = (mode, kind) => {
    if (mode === 'disabled' || (mode === 'readonly' && ['PeoplePicker', 'LinkValue'].includes(kind))) return 'body'
    return ['DateRange', 'LinkValue'].includes(kind) && mode === 'edit' ? 'first-inside' : 'control'
  }
  const wrongLabels = []
  for (const mode of ['edit', 'readonly', 'disabled']) for (const kind of LABEL_FIRSTS) {
    const got = await clickLabel(`${mode}-${kind}`), want = labelWant(mode, kind)
    const native = mode === 'edit' && ['Checkbox', 'Switch', 'NumberInput'].includes(kind)
    const toggled = kind === 'Checkbox' || kind === 'Switch' ? String(mode === 'edit') : null
    if (got.on !== want || got.open !== 0 || got.checked !== toggled || (want !== 'body' && !native && !got.pointer)) wrongLabels.push({ mode, kind, want, ...got })
  }
  check('G-label-focus', 'contract', `滑鼠點標籤 → 焦點在第一個控件(${LABEL_FIRSTS.length} 種 × 編輯、唯讀),選單與提示沒開、不畫鍵盤焦點框;停用的不動;勾選只切一次`, wrongLabels.length === 0, wrongLabels)
  const own = await clickLabel('own'), prevented = await clickLabel('prevented')
  const labelClicks = await page.evaluate(() => window.__labelClicks)
  check('G-label-own-click', 'contract', '產品給標籤的 onClick 只跑一次、焦點照交;它擋了預設 → 不交',
    own.on === 'control' && prevented.on === 'body' && labelClicks.own === 1 && labelClicks.prevented === 1, { own, prevented, labelClicks })
  await remount(page)

  // ═══ 對話框裡的更新表單(2026-10-01 下午)═══
  const DLG = '#form-dialog[data-state="open"]'
  const DSUB = '[data-dialog-submit]'
  const dsnap = () => page.evaluate(() => {
    const ae = document.activeElement
    const sec = document.querySelector('section[aria-label="對話框表單"]')
    const sub = document.querySelector('[data-dialog-submit]')
    const label = ae?.getAttribute?.('aria-label') ?? (ae instanceof HTMLInputElement ? ae.name : (ae?.textContent ?? '').trim().slice(0, 16))
    return {
      dialog: !!document.querySelector('#form-dialog[data-state="open"]'),
      active: !ae || ae === document.body ? 'BODY' : `${ae.tagName}${label ? `:${label}` : ''}`,
      activeIsSubmit: !!sub && ae === sub,
      name: document.querySelector('#form-dialog input[name="name"]')?.value ?? null,
      due: document.querySelector('[data-due]')?.textContent ?? null,
      calendar: !!document.querySelector('[role="dialog"][aria-label="日期選擇"]'),
      submits: Number(sec?.dataset.submits), clicks: Number(sec?.dataset.submitClicks),
      busy: sub?.getAttribute('aria-busy') === 'true', ariaDisabled: sub?.getAttribute('aria-disabled') === 'true', nativeDisabled: sub?.disabled ?? null,
      focusable: sub?.hasAttribute('data-disabled-focusable') ?? false,
    }
  })
  const openDlg = async () => {
    await remount(page)
    await click(page, '[data-open-dialog]')
    await page.waitForSelector(DLG, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框沒開') })
    await settle(page); await focusStable(page)
  }

  // R-return:乾淨的對話框按 Esc 關閉 → 焦點回開啟鈕
  await openDlg()
  await press(page, 'Escape'); await focusStable(page)
  let g = await dsnap()
  check('R-return', 'contract', '受控、沒有 DialogTrigger 的 Dialog 按 Esc 關閉 → 焦點回到開啟它的按鈕(不是 body)', !g.dialog && g.active === 'BUTTON:開啟設定', g)

  // R4-dialog:改過的欄位 Esc → 回復、對話框不關;再 Esc → 關
  await openDlg()
  await click(page, '#form-dialog input[name="name"]'); await press(page, 'End'); await type(page, ' v2')
  await press(page, 'Escape'); await focusStable(page)
  const afterEsc1 = await dsnap()
  await press(page, 'Escape'); await focusStable(page)
  const afterEsc2 = await dsnap()
  check('R4-dialog', 'contract', '對話框裡改過的欄位按 Esc → 值回「產品路線圖」、對話框不關、焦點留在欄位;再按一下才關',
    afterEsc1.dialog && afterEsc1.name === '產品路線圖' && afterEsc1.active === 'INPUT:name' && !afterEsc2.dialog, { afterEsc1, afterEsc2 })

  // R4-one-layer:可打字的 DatePicker 值改過(打新日期 + Enter 提交)、日曆開著 → Esc 只關日曆、值不動;再 Esc 回復值;再 Esc 關
  await openDlg()
  await page.focus('#form-dialog input[role="combobox"]'); await settle(page)
  await clearFocused(page); await type(page, '2026/04/01'); await press(page, 'Enter')
  g = await dsnap()
  if (g.due !== '2026-04-01') throw new InstrumentError(`打新日期 + Enter 後值不是 2026-04-01:${JSON.stringify(g)}`)
  // 用滑鼠點欄位開日曆:焦點留在輸入框(date-picker.tsx openedByPointerRef),這一下 Esc 的「最內層」才是日曆本身 ——
  // 鍵盤開(↓)焦點會進日曆、落在有 Tooltip 的「上一個月」上,第一下 Esc 收的是 Tooltip(也是一層),量不到本列要的「日曆 vs 欄位」
  await click(page, '#form-dialog input[role="combobox"]')
  await page.waitForSelector('[role="dialog"][aria-label="日期選擇"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('日曆沒開') })
  await settle(page); await focusStable(page)
  await press(page, 'Escape'); await focusStable(page)
  const oneA = await dsnap()
  await press(page, 'Escape'); await focusStable(page)
  const oneB = await dsnap()
  await press(page, 'Escape'); await focusStable(page)
  const oneC = await dsnap()
  check('R4-one-layer', 'contract', '可打字的 DatePicker 值改成 2026-04-01、日曆開著按 Esc → 只關日曆、值仍 2026-04-01、對話框不關;再 Esc → 值回 2026-03-12;再 Esc → 關對話框',
    oneA.dialog && !oneA.calendar && oneA.due === '2026-04-01' && oneB.dialog && oneB.due === '2026-03-12' && !oneC.dialog, { oneA, oneB, oneC })

  // R9-busy:忙碌鈕本身(BusyFixture,不經 hook —— hook 的重入防護與 submitDisabled 會掩蓋 Button 的 loading 路徑)
  const BUSY = '[data-busy-submit]'
  const bsnap = () => page.evaluate(() => {
    const b = document.querySelector('[data-busy-submit]')
    const f = document.querySelector('form[aria-label="忙碌鈕"]')
    const ae = document.activeElement
    return {
      active: !ae || ae === document.body ? 'BODY' : ae === b ? 'BUSY-BUTTON' : `${ae.tagName}:${ae.getAttribute('name') ?? ''}`,
      busy: b?.getAttribute('aria-busy') === 'true', ariaDisabled: b?.getAttribute('aria-disabled') === 'true', nativeDisabled: b?.disabled ?? null,
      submits: Number(f?.dataset.busySubmits), clicks: Number(f?.dataset.busyClicks),
    }
  })
  await remount(page)
  await page.locator(BUSY).scrollIntoViewIfNeeded(); await settle(page)
  await pressAndRelease(page, BUSY)
  const busy = await bsnap()
  // 忙碌中:同一張表的欄位裡按 Enter(隱含送出 = 瀏覽器對預設送出鈕派 click)+ 再按一次送出鈕 → 都不送出
  // (Playwright 的可操作性檢查把 aria-disabled="true" 當停用、不肯按;這裡要量的正是「真的按下去產品擋不擋」→ force)
  await click(page, 'form[aria-label="忙碌鈕"] input[name="memo"]'); await press(page, 'Enter')
  const afterEnter = await bsnap()
  await page.click(BUSY, { force: true }); await settle(page); await focusStable(page)
  const afterRetry = await bsnap()
  check('R9-busy', 'contract', '忙碌鈕(loading)用滑鼠按下 → 焦點仍在它上面、aria-busy、原生 disabled=false;忙碌中在同一張表的欄位按 Enter(隱含送出)與再按一次都不送出(submit 事件 1 次、consumer onClick 1 次)',
    busy.active === 'BUSY-BUTTON' && busy.busy && busy.nativeDisabled === false && busy.submits === 1
    && afterEnter.submits === 1 && afterRetry.submits === 1 && afterRetry.clicks === 1 && afterRetry.busy, { busy, afterEnter, afterRetry })
  await page.evaluate(() => window.__releaseBusy?.()); await settle(page)

  // R9-saved / R9-leave / R4-saved:對話框裡的更新表單(經 hook;送出中 = await,何時結束由量具放行)
  await openDlg()
  await click(page, '#form-dialog input[name="name"]'); await press(page, 'End'); await type(page, ' v2')
  await pressAndRelease(page, DSUB)
  const dialogBusy = await dsnap()
  await page.evaluate(() => window.__releaseDialogSubmit?.())
  await waitUntil(page, () => document.querySelector('[data-dialog-submit]')?.getAttribute('aria-busy') !== 'true', '送出完成(aria-busy 消失)')
  await focusStable(page)
  const saved = await dsnap()
  check('R9-saved', 'contract', '存檔完成 → 焦點仍在送出鈕、aria-disabled="true" + data-disabled-focusable、原生 disabled=false(可聚焦的停用,不掉到 body)',
    saved.activeIsSubmit && saved.ariaDisabled && saved.focusable && saved.nativeDisabled === false && saved.dialog && saved.submits === 1, { dialogBusy, saved })
  await press(page, 'Tab'); await focusStable(page)
  const afterTab = await dsnap()
  await press(page, 'Shift+Tab'); await focusStable(page)
  const afterShiftTab = await dsnap()
  check('R9-leave', 'contract', '接著按 Tab → 焦點往下走、送出鈕回到原生 disabled;Shift+Tab 回不到它(離開 Tab 序)',
    !afterTab.activeIsSubmit && afterTab.active !== 'BODY' && afterTab.nativeDisabled === true && !afterShiftTab.activeIsSubmit && afterShiftTab.active !== 'BODY', { afterTab, afterShiftTab })
  await click(page, '#form-dialog input[name="name"]'); await press(page, 'End'); await type(page, ' x')
  await press(page, 'Escape'); await focusStable(page)
  const savedEsc = await dsnap()
  check('R4-saved', 'contract', '存檔後再改欄位按 Esc → 回到剛存的「產品路線圖 v2」,不是存檔前的「產品路線圖」;對話框不關',
    savedEsc.dialog && savedEsc.name === '產品路線圖 v2', savedEsc)
  await press(page, 'Escape')

  // ═══ 送出成功 → Toast ═══
  const tsnap = (formLabel) => page.evaluate((lbl) => ({
    polite: document.querySelector('[data-toast-live-region="polite"]')?.textContent ?? null,
    toasts: document.querySelectorAll('[data-sonner-toast]').length,
    statusInForm: document.querySelectorAll(`form[aria-label="${lbl}"] [role="status"]`).length,
    alert: document.querySelector(`form[aria-label="${lbl}"] [role="alert"]`)?.textContent ?? null,
    readonly: !!document.querySelector(`form[aria-label="${lbl}"] [role="img"]`),
  }), formLabel)
  /** 送出之後還留在這張表單裡的字(Select 給 `name` 定位用的隱藏 input 聚焦不到,不算) */
  const filled = (scope) => page.$$eval(`${scope} input, ${scope} textarea`, (els) => els.filter((el) => el.tabIndex >= 0).map((el) => el.value).filter(Boolean))
  // 等「送出結果出現」(Toast / 錯誤 / 修改前建置的表單內「已儲存 ✓」朗讀區)—— 等不到也照樣讀快照、進判定(見 waitForOutcome):
  // 「送出成功卻什麼回饋都沒有」就是這幾列要抓的缺陷,不是儀器失效
  await view(page, 'story-field', formSel(UPDATE))
  await click(page, inputSel(UPDATE, 'name')); await press(page, 'End'); await type(page, ' v2')
  await click(page, `${formSel(UPDATE)} button[type="submit"]`)
  const seenUpdate = await waitForOutcome(page, () => document.querySelectorAll('[data-sonner-toast]').length > 0 || document.querySelector('form[aria-label="專案設定"] [role="alert"]') || (document.querySelector('form[aria-label="專案設定"] [role="status"]')?.textContent ?? '').trim() !== '')
  const tUpdate = { ...(await tsnap(UPDATE)), outcomeSeen: seenUpdate }
  await view(page, 'story-field', formSel(UPDATE))
  await click(page, inputSel(UPDATE, 'name')); await clearFocused(page); await type(page, '產品路線圖 Q3')
  await click(page, `${formSel(UPDATE)} button[type="submit"]`); await focusStable(page)
  const tUpdateBiz = await tsnap(UPDATE)
  check('T-update', 'contract', '更新表單送出成功 → Toaster polite 朗讀區 =「專案設定已儲存」、一則 Toast、表單內沒有 role=status;業務驗證擋下(名稱重複)→ 沒有 Toast、FieldError「此專案名稱已存在」',
    tUpdate.polite === '專案設定已儲存' && tUpdate.toasts >= 1 && tUpdate.statusInForm === 0 && tUpdateBiz.toasts === 0 && tUpdateBiz.alert === '此專案名稱已存在' && tUpdateBiz.polite !== '專案設定已儲存', { tUpdate, tUpdateBiz })
  await view(page, 'story-field', formSel(CREATE))
  await click(page, `${formSel(CREATE)} button[type="submit"]`); await focusStable(page)
  const blankErrors = await page.$$eval(`${formSel(CREATE)} [role="alert"]`, (els) => els.map((el) => el.textContent.trim()).filter(Boolean))
  await click(page, inputSel(CREATE, 'name')); await type(page, 'Checkout revamp')
  await click(page, inputSel(CREATE, 'ownerEmail')); await type(page, 'pm@acme.com')
  await click(page, `${formSel(CREATE)} button[type="submit"]`)
  const seenCreate = await waitForOutcome(page, () => document.querySelectorAll('[data-sonner-toast]').length > 0 || document.querySelector('form[aria-label="建立專案"] [role="alert"]') || (document.querySelector('form[aria-label="建立專案"] [role="status"]')?.textContent ?? '').trim() !== '')
  const tCreate = { ...(await tsnap(CREATE)), outcomeSeen: seenCreate, blankErrors, left: await filled(formSel(CREATE)) }
  check('T-create', 'contract', '建立表單沒填就送出 → 兩欄都報必填;送出成功 → polite 朗讀區 =「專案已建立」、一則 Toast、表單內沒有 role=status、欄位清空',
    tCreate.polite === '專案已建立' && tCreate.toasts >= 1 && tCreate.statusInForm === 0 && tCreate.left.length === 0 && blankErrors.join() === '專案名稱必填,Email 必填', tCreate)
  const RATING = '為這次服務評分'
  await view(page, 'rating-form', `form[aria-label="${RATING}"]`)
  // R-sole:需要填的只有評分 → 沒給分時送出鈕停用、給了分就可按(焦點不在鈕上 → 讀原生 disabled)
  const ratingSubmitState = () => page.$eval(`form[aria-label="${RATING}"] button[type="submit"]`, (b) => ({ disabled: b.disabled, ariaDisabled: b.getAttribute('aria-disabled') }))
  const soleBlank = await ratingSubmitState()
  await page.focus(`form[aria-label="${RATING}"] [role="slider"]`); await settle(page)
  await press(page, 'ArrowRight'); await press(page, 'ArrowRight'); await press(page, 'ArrowRight')
  const soleRated = await ratingSubmitState()
  check('R-sole', 'contract', '需要填的欄位只有一個(評分,soleRequiredField):沒給分時「送出評分」停用,給 3 星後可按',
    soleBlank.disabled === true && soleRated.disabled === false && soleRated.ariaDisabled !== 'true', { soleBlank, soleRated })
  // 用鍵盤送出:瀏覽器這時會替程式落點畫焦點框,要掛上 DS 樣式才量得到有沒有
  const style = await page.addStyleTag({ content: STYLE })
  await press(page, 'Tab'); await press(page, 'Enter')
  const seenRating = await waitForOutcome(page, () => document.querySelectorAll('[data-sonner-toast]').length > 0 || document.querySelector('form[aria-label="為這次服務評分"] [role="alert"]') || (document.querySelector('form[aria-label="為這次服務評分"] [role="status"]')?.textContent ?? '').trim() !== '')
  const tRating = { ...(await tsnap(RATING)), outcomeSeen: seenRating, ...(await page.$eval(formSel(RATING), (f) => ({ submitLeft: !!f.querySelector('button[type="submit"]'), focusInForm: f.contains(document.activeElement), landing: { onForm: document.activeElement === f, focusVisible: f.matches(':focus-visible'), ring: getComputedStyle(f).outlineStyle } }))) }
  await style.evaluate((el) => el.remove())
  check('T-rating', 'contract', '評分送出成功 → polite 朗讀區 =「評分已送出」、一則 Toast、表單內沒有 role=status、評分欄切成唯讀(role=img)、送出鈕收掉、焦點還在表單上;用鍵盤送出時表單外面沒有焦點框',
    tRating.polite === '評分已送出' && tRating.toasts >= 1 && tRating.statusInForm === 0 && tRating.readonly && !tRating.submitLeft && tRating.focusInForm && tRating.landing.ring === 'none', tRating)

  // ═══ 邀請:寄出後,邀請欄清空、邀請對話框關掉 ═══
  const toastSeen = () => waitForOutcome(page, () => document.querySelectorAll('[data-sonner-toast]').length > 0)
  const off = (sel) => page.$eval(sel, (el) => el.disabled || el.getAttribute('aria-disabled') === 'true')
  const after = (scope) => page.evaluate((s) => ({
    errors: Array.from(document.querySelectorAll(`${s} [role="alert"]`)).map((el) => el.textContent.trim()).filter(Boolean),
    focus: document.activeElement?.getAttribute('name') ?? document.activeElement?.tagName,
    toasts: document.querySelectorAll('[data-sonner-toast]').length,
  }), scope)
  const blocked = (r, errors, focus) => r.toasts === 0 && r.errors.join() === errors.join() && r.focus === focus
  const ROW = '[role="dialog"] form'
  await view(page, 'story-invite-row', 'button')
  // 地址尾巴多一個空格(貼上的常這樣)也寄得出去:`type="email"` 會去掉頭尾空白
  await click(page, `${ROW} input[name="email"]`); await type(page, 'new.hire@acme.com ')
  await click(page, `${ROW} button[type="submit"]`)
  const tRow = { outcomeSeen: await toastSeen(), left: await filled(ROW) }
  // 「邀請成員」對話框:做完就關 → 頁尾
  const INVITE = '[role="dialog"][data-state="open"]'
  const SEND = `${INVITE} button:has-text("寄出邀請")`
  const openInvite = () => click(page, 'main button')
  await view(page, 'story-invite-dialog', 'button')
  await openInvite()
  const tDlg = { blankOff: await off(SEND) }
  await click(page, `${INVITE} input[name="email"]`); await type(page, 'new.hire')
  await click(page, SEND)
  tDlg.badFormat = await after(INVITE)
  if (await page.$(INVITE)) { await click(page, `${INVITE} input[name="email"]`); await press(page, 'End'); await type(page, '@acme.com '); await click(page, SEND) }
  tDlg.outcomeSeen = await toastSeen()
  tDlg.sent = { stillOpen: !!(await page.$(INVITE)), focus: await page.evaluate(() => document.activeElement?.textContent) }
  if (!tDlg.sent.stillOpen) await openInvite()
  tDlg.reopened = await filled(INVITE)
  check('T-invite', 'contract', '分享名單的邀請欄寄出後 → 跳 Toast、欄位清空;「邀請成員」對話框:沒填時停用、打錯報在欄位下方、寄出後跳 Toast 並關掉(焦點回開啟它的那一顆),再打開是空白的',
    tRow.outcomeSeen && tRow.left.length === 0
    && tDlg.blankOff && blocked(tDlg.badFormat, ['Email 格式不正確'], 'email') && tDlg.outcomeSeen
    && !tDlg.sent.stillOpen && tDlg.sent.focus === '邀請成員加入專案' && tDlg.reopened.length === 0, { tRow, tDlg })

  // ═══ 浮層裡的表單:送出成功 → Toast、關閉;下次打開 reset()(2026-10-07)═══
  // 浮層是 Radix Dialog(Sheet 同),內容 role=dialog;Toast 以「這則文案的 [data-sonner-toast] 多一則」判(朗讀區可能還留著上一則同樣的字)
  const OPEN = '[role="dialog"][data-state="open"]'
  const ostate = (title) => page.evaluate(({ title, OPEN }) => {
    const dlg = document.querySelector(OPEN)
    return {
      open: !!dlg,
      toasts: Array.from(document.querySelectorAll('[data-sonner-toast]')).filter((el) => (el.textContent ?? '').includes(title)).length,
      alert: dlg?.querySelector('[role="alert"]')?.textContent?.trim() ?? null,
      first: dlg?.querySelector('input')?.value ?? null,
    }
  }, { title, OPEN })
  const openOverlay = async (trigger) => {
    await click(page, `main button:has-text("${trigger}")`)
    await page.waitForSelector(OPEN, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`按「${trigger}」浮層沒開`) })
    await settle(page); await focusStable(page)
  }
  const closeOverlay = async () => {
    for (let i = 0; i < 3 && (await page.$(OPEN)); i += 1) await press(page, 'Escape')
    if (await page.$(OPEN)) throw new InstrumentError('浮層收不掉')
  }
  /** 一則浮層表單:空白送出(只看報錯)→ 填好送出 → 再打開;回傳每一步的狀態 */
  const overlayForm = async ({ name, trigger, submit, title, fill, blankSubmit }) => {
    await view(page, name, 'button')
    await openOverlay(trigger)
    let blank = null
    if (blankSubmit) { await click(page, `${OPEN} button:has-text("${submit}")`); await focusStable(page); blank = await ostate(title) }
    await page.click(`${OPEN} input`); await settle(page)
    await clearFocused(page); await type(page, fill)
    const before = await ostate(title)
    await click(page, `${OPEN} button:has-text("${submit}")`)
    const seen = await waitForOutcome(page, () => !document.querySelector('[role="dialog"][data-state="open"]'))
    const after = { ...(await ostate(title)), outcomeSeen: seen }
    if (after.open) await closeOverlay()
    await openOverlay(trigger)
    const reopened = await ostate(title)
    await closeOverlay()
    return { blank, before, after, reopened }
  }
  // 觸發鈕 2026-10-20 改成使用者會按的動作(「開啟 Modal」→「建立專案」、「檢視成員詳情」→「編輯 <存下的名字>」;獨立驗證 OV-14 / OV-V04)
  const tDialog = await overlayForm({ name: 'story-dialog', trigger: '建立專案', submit: '建立', title: '專案已建立', fill: 'Checkout revamp', blankSubmit: true })
  check('T-dialog', 'contract', 'Dialog「表單」:空白送出 → 報「專案名稱必填」、不關、沒有 Toast;填好送出 → 多一則「專案已建立」Toast、對話框關閉;再打開 → 欄位是空白(建立表單打開時 reset)',
    tDialog.blank?.open && tDialog.blank.alert === '專案名稱必填' && tDialog.blank.toasts === 0
    && !tDialog.after.open && tDialog.after.toasts === tDialog.before.toasts + 1 && tDialog.reopened.first === '', tDialog)
  const tSheetCreate = await overlayForm({ name: 'story-sheet-create', trigger: '建立新專案', submit: '建立專案', title: '專案已建立', fill: 'Q2 產品路線圖', blankSubmit: true })
  const tSheetEdit = await overlayForm({ name: 'story-sheet-edit', trigger: '編輯 Ada Chen', submit: '儲存變更', title: '成員資料已儲存', fill: 'Ada Chen-Wu', blankSubmit: false })
  check('T-sheet', 'contract', 'Sheet「建立新專案」同 T-dialog(空白報錯不關、送出成功多一則「專案已建立」並關閉、再打開是空白);「編輯成員詳情」改名送出 → 多一則「成員資料已儲存」並關閉、再打開是剛存的「Ada Chen-Wu」',
    tSheetCreate.blank?.open && tSheetCreate.blank.alert === '專案名稱必填' && tSheetCreate.blank.toasts === 0
    && !tSheetCreate.after.open && tSheetCreate.after.toasts === tSheetCreate.before.toasts + 1 && tSheetCreate.reopened.first === ''
    && !tSheetEdit.after.open && tSheetEdit.after.toasts === tSheetEdit.before.toasts + 1 && tSheetEdit.reopened.first === 'Ada Chen-Wu', { tSheetCreate, tSheetEdit })

  // ═══ 標了必填的兩張設定表單:空白送不出去(BL-976)═══
  const clear = async (sel) => { await click(page, sel); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Delete'); await settle(page) }
  const has = async (sel) => !!(await page.$(sel))
  const PANE = `${OPEN} aside`
  const PANE_SAVE = `${PANE} [data-slot="surface-footer"] button:has-text("儲存")`
  const PANE_NAME = `${PANE} input[name="name"]`
  await view(page, 'story-side-panel', 'button')
  await click(page, 'main button:has-text("任務類型設定")')
  await page.waitForSelector(PANE_SAVE, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按「任務類型設定」面板沒開,或面板的頁尾沒有「儲存」') })
  const rPanel = { pristineOff: await off(PANE_SAVE) }
  await clear(PANE_NAME)
  await click(page, PANE_SAVE)
  rPanel.blank = await after(PANE)
  await click(page, PANE_NAME); await type(page, '待測試'); await press(page, 'Enter')
  rPanel.saved = await toastSeen()
  const PROJECT = '[role="dialog"][data-state="open"]:has([role="tablist"])'
  const openProject = async () => {
    await click(page, 'main button:has-text("專案設定")')
    await page.waitForSelector(PROJECT, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按「專案設定」對話框沒開') })
  }
  const SAVE = `${PROJECT} button:has-text("儲存")`
  const NAME = `${PROJECT} input[name="name"]`
  await view(page, 'story-project-settings', 'button')
  await openProject()
  const rProject = { pristineOff: await off(SAVE) }
  await clear(NAME)
  await click(page, SAVE)
  rProject.blank = await after(PROJECT)
  await click(page, NAME); await type(page, 'acme'); await click(page, SAVE)
  rProject.saved = await toastSeen()
  check('T-required', 'contract', '專案設定「一般」(按鈕接在欄位下方)與並排面板(按鈕在面板頁尾),標了必填的欄位空白送不出去:沒改時送出鈕停用;清空再送 → 欄位報錯、焦點在第一個錯、沒有 Toast;補好再送(面板那張在欄位裡按 Enter)→ 跳 Toast',
    rPanel.pristineOff && blocked(rPanel.blank, ['狀態名稱必填'], 'name') && rPanel.saved
    && rProject.pristineOff && blocked(rProject.blank, ['專案名稱必填'], 'name') && rProject.saved, { rPanel, rProject })

  // ═══ 分頁的設定對話框:每一頁各自存,存完不關(dialog.spec.md「Footer 按鈕」)═══
  const ASK = '[role="dialog"][data-state="open"]:not(:has([role="tablist"]))'
  const CLOSE = `${PROJECT} button[data-dismiss]`
  // 弄壞的版本可能多跳一個確認框或把按鈕停用 → 點不到就往下量,由量到的值判紅,不讓整支中斷
  const tap = async (sel) => { await page.click(sel, { timeout: 2000 }).catch(() => {}); await settle(page) }
  const tabTo = (name) => tap(`${PROJECT} [role="tab"]:has-text("${name}")`)
  // 按 ×;有問就選「不儲存並關閉」,下一段從關著開始。回傳:有沒有問、關了沒
  const closeProject = async () => {
    await tap(CLOSE)
    const asked = await has(ASK)
    if (asked) await tap(`${ASK} button:has-text("不儲存並關閉")`)
    return { asked, closed: !(await has(PROJECT)) }
  }
  const nameNow = async () => ((await has(NAME)) ? page.$eval(NAME, (el) => el.value) : null)
  const buttons = () => page.evaluate((s) => { const d = document.querySelector(s); return [`${d?.querySelectorAll('[data-slot="surface-footer"]').length} 頁尾`, ...Array.from(d?.querySelectorAll('button') ?? []).map((el) => el.textContent.trim()).filter((t) => /儲存|還原|取消/.test(t))].join(' ') }, PROJECT)
  // 表格的格子:<成員 id>:<欄 id>(data-table.tsx data-cell-id)
  const memberCell = (id) => `${PROJECT} [data-cell-id="${id}"]`
  const ROLE = memberCell('bob:access')
  const ADDED = memberCell('ethan.park@acme.com:member')
  await view(page, 'story-project-settings', 'button')
  await openProject()
  const tTabs = { general: await buttons() }
  await tap(NAME); await press(page, 'End'); await type(page, ' v2')
  await tabTo('成員'); tTabs.members = await buttons()
  tTabs.askedOnSwitch = await has(ASK)
  await tabTo('一般'); tTabs.keptOnSwitch = await nameNow()
  await tap(CLOSE); tTabs.askedOnClose = await has(ASK)
  if (tTabs.askedOnClose) await tap(`${ASK} button:has-text("取消")`)
  tTabs.keptOnCancel = await nameNow()
  await tap(SAVE)
  tTabs.saved = { toast: await toastSeen(), stillOpen: await has(PROJECT) }
  if (!tTabs.saved.stillOpen) await openProject()
  await tabTo('成員'); await tap(ROLE); await tap('[role="option"]:has-text("檢視者")')
  // 表格上方的搜尋:職稱、Email 都找得到人;找不到時表格是空狀態、讀屏念得出來。接著就在「找不到」的時候新增成員 → 加完搜尋詞清掉,新的那一列看得到
  const SEARCH = `${PROJECT} input[aria-label="搜尋成員"]`
  const membersNow = () => page.$$eval(`${PROJECT} [data-cell-id$=":member"]`, (els) => [...new Set(els.map((el) => el.getAttribute('data-cell-id').split(':')[0]))].join(' '))
  tTabs.search = {}
  for (const word of ['品牌顧問', 'dave.lin@', '會計']) { await clear(SEARCH); await type(page, word); await settle(page); tTabs.search[word] = await membersNow() }
  // 空狀態:讀屏念的那一句,畫面上也要有同一句
  const emptyNow = () => page.evaluate((s) => { const d = document.querySelector(s); const said = d?.querySelector('span[role="status"]')?.textContent ?? null; return { said, shown: Boolean(said) && [...(d?.querySelectorAll('[role="tabpanel"] *') ?? [])].some((el) => !el.children.length && !el.closest('[role="status"]') && el.textContent === said) } }, PROJECT)
  tTabs.noMatch = await emptyNow()
  await tap(`${PROJECT} button:has-text("新增成員")`)
  tTabs.addBlankOff = await off(`${ASK} button[type="submit"]`)
  await tap(`${ASK} [role="combobox"]`); await tap('[role="option"]:has-text("Ethan Park")'); await press(page, 'Escape')
  await tap(`${ASK} button[type="submit"]`)
  tTabs.addClosed = !(await has(ASK)) && (await has(PROJECT))
  tTabs.addShown = { query: await page.$eval(SEARCH, (el) => el.value).catch(() => null), row: await has(ADDED) }
  tTabs.afterChange = await closeProject()
  if (tTabs.afterChange.closed) await openProject()
  await tabTo('成員')
  tTabs.kept = { role: await page.$eval(ROLE, (el) => el.textContent.trim()).catch(() => null), added: await has(ADDED) }
  await tabTo('一般'); await tap(NAME); await press(page, 'End'); await type(page, ' v3')
  tTabs.discarded = await closeProject()
  if (tTabs.discarded.closed) await openProject()
  tTabs.discarded.reopened = await nameNow()
  // 一個一個移除到沒有人。表頭有一份量寬用的隱形移除鈕(排最前面)→ 按最後一顆
  await tabTo('成員')
  for (let i = 0; i < 12 && (await membersNow()); i++) { await page.locator(`${PROJECT} button[aria-label^="移除 "]`).last().click({ timeout: 2000 }).catch(() => {}); await settle(page); await tap(`${ASK} button:has-text("移除")`) }
  tTabs.nobody = { left: await membersNow(), ...(await emptyNow()) }
  check('T-tabs', 'contract', '專案設定(分頁的設定對話框):兩頁都沒有頁尾、「儲存」「還原」只在「一般」;存完跳 Toast、對話框不關;切頁不問、改到一半的字還在;沒存就按 × → 先問,取消留著修改,不儲存 → 關掉、再打開是上次存的值;「成員」在格子裡換角色、按「新增成員」加一位(沒選人時停用)都是做了就生效,按 × 直接關、再打開都還在;搜尋比得到職稱與 Email,找不到時有空狀態、念得出來,這時新增成員會清掉搜尋詞、新的那一列看得到;成員全部移除 → 寫「還沒有成員」,不寫找不到',
    tTabs.general === '0 頁尾 儲存 還原' && tTabs.members === '0 頁尾'
    && !tTabs.askedOnSwitch && tTabs.keptOnSwitch === '官網改版 v2' && tTabs.askedOnClose && tTabs.keptOnCancel === '官網改版 v2'
    && tTabs.saved.toast && tTabs.saved.stillOpen && tTabs.addBlankOff && tTabs.addClosed
    && tTabs.search['品牌顧問'] === 'carol' && tTabs.search['dave.lin@'] === 'dave' && tTabs.search['會計'] === ''
    && tTabs.noMatch.said === '找不到符合「會計」的成員' && tTabs.noMatch.shown && tTabs.addShown.query === '' && tTabs.addShown.row
    && !tTabs.afterChange.asked && tTabs.afterChange.closed && tTabs.kept.role === '檢視者' && tTabs.kept.added
    && tTabs.discarded.closed && tTabs.discarded.reopened === '官網改版 v2'
    && tTabs.nobody.left === '' && tTabs.nobody.said === '還沒有成員' && tTabs.nobody.shown, tTabs)

  // ═══ Email 欄:打錯只有欄位下方那一則,尾巴多一個空格照樣送得出去 ═══
  await page.evaluate(() => { window.__nativeInvalid = 0; document.addEventListener('invalid', () => { window.__nativeInvalid += 1 }, true) })
  const emails = []
  for (const [where, story, scope, name, message, required, submit, others, passed] of [
    ['步驟引導', 'story-steps', 'form[aria-label="基本資料"]', 'email', '電子郵件格式不正確', '電子郵件必填', '下一步', { name: 'Ada Chen', phone: '0912345678' }, () => !!document.querySelector('form[aria-label="帳號設定"]')],
    ['編輯成員詳情', 'story-sheet-edit', OPEN, 'email', 'Email 格式不正確', 'Email 必填', '儲存變更', {}, () => !document.querySelector('[role="dialog"][data-state="open"]')],
    ['更新表單', 'story-field', formSel(UPDATE), 'ownerEmail', 'Email 格式不正確', 'Email 必填', '', {}, () => document.querySelectorAll('[data-sonner-toast]').length > 0],
    ['建立表單', 'story-field', formSel(CREATE), 'ownerEmail', 'Email 格式不正確', 'Email 必填', '', { name: 'Checkout revamp' }, () => document.querySelectorAll('[data-sonner-toast]').length > 0],
  ]) {
    await view(page, story, story === 'story-sheet-edit' ? 'button' : scope)
    if (story === 'story-sheet-edit') await openOverlay('編輯 Ada Chen')
    const field = `${scope} input[name="${name}"]`, send = submit ? `${scope} button:has-text("${submit}")` : `${scope} button[type="submit"]`
    for (const [key, text] of Object.entries(others)) { await click(page, `${scope} input[name="${key}"]`); await type(page, text) }
    await page.evaluate(() => { window.__nativeInvalid = 0 })
    await click(page, field); await clearFocused(page); await click(page, send); await focusStable(page)
    const blank = await after(scope)
    await click(page, field); await type(page, 'ada@')
    await click(page, send); await focusStable(page)
    const wrong = { ...(await after(scope)), native: await page.evaluate(() => window.__nativeInvalid) }
    await click(page, field); await clearFocused(page); await type(page, 'ada@acme.com ')
    await click(page, send)
    const sent = await waitForOutcome(page, passed)
    if (blank.errors.join() !== required || blank.focus !== name || wrong.errors.join() !== message || wrong.focus !== name || wrong.native !== 0 || !sent) emails.push({ where, blank, wrong, sent, errors: (await after('body')).errors })
  }
  check('T-email', 'contract', '四處 Email 欄(步驟引導、編輯成員詳情、更新與建立表單):沒填就送出報必填;打錯只有欄位下方那一則、瀏覽器自己的驗證沒有插手;尾巴多一個空格照樣送得出去', emails.length === 0, emails)

  // ═══ 頁面一掛上就發的通知,讀屏也要聽得到(BL-1247)═══
  // 使用端開發模式(--react19-strict)故意把 effect 跑兩次,這一頁就真的發了兩輪、畫面上也是兩輪;期望值照發了幾輪寫。
  // 不管哪個模式:朗讀區只寫一次字,念的則數 = 畫面上的則數(多念 = 同一則被補念兩次)
  const rounds = REACT19_STRICT ? 2 : 1
  const spoken = (text) => (text ? Array(rounds).fill(text).join('。') : '')
  const early = async (how, toasts, polite, assertive) => {
    await page.evaluate((v) => { window.__early = v; window.__earlyWrites = 0 }, { how, toasts })
    await view(page, 'early-toast', 'p')
    const seen = polite || assertive ? await waitForOutcome(page, () => window.__earlyTextAt != null) : null
    const got = await page.evaluate(() => ({
      polite: document.querySelector('[data-toast-live-region="polite"]').textContent,
      assertive: document.querySelector('[data-toast-live-region="assertive"]').textContent,
      writes: window.__earlyWrites,
      onScreen: document.querySelectorAll('[data-sonner-toast]').length,
      after: window.__earlyTextAt == null ? null : Math.ceil(window.__earlyTextAt - window.__earlyAt),
    }))
    const open = toasts.filter((one) => !one.gone).length * rounds
    return { how, ok: got.polite === spoken(polite) && got.assertive === spoken(assertive) && got.writes === 1 && got.onScreen === open && (seen === null || got.after >= 100), seen, ...got }
  }
  const earlyRuns = [
    await early('useEffect', [{ title: '草稿已還原', description: '上次改到一半' }], '草稿已還原。上次改到一半', ''),
    await early('useLayoutEffect', [{ title: '連線中斷', variant: 'error' }], '', '連線中斷'),
    await early('useEffect', [{ title: '草稿已還原' }, { title: '有新版本' }], '草稿已還原。有新版本', ''),
    await early('useEffect', [{ title: '已收掉的', gone: true }, { title: '有新版本' }], '有新版本', ''),
  ]
  check('T-early', 'contract', '頁面一掛上就發通知、寫在 <Toaster> 前面(useEffect、useLayoutEffect;上一頁的 Toaster 正被換掉時也算)→ 朗讀區補念:標題與描述、錯誤走插播那一區、兩則都念、已收掉的不念、每則只念一次;朗讀區放進頁面 100ms 後才寫字',
    earlyRuns.every((run) => run.ok), earlyRuns)

  // ═══ 並排面板關掉、刪掉一列之後,焦點回列尾的筆(dialog.stories.tsx focusPencil)═══
  // 掛上真的樣式:沒有樣式,表頭那份隱形的筆也算看得見,量不出找錯顆。減少動態:確認框按下就收起,不用等淡出
  const paneStyle = await page.addStyleTag({ content: STYLE })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const openPane = async () => {
    await view(page, 'story-side-panel', 'button')
    await click(page, 'main button:has-text("任務類型設定")')
    await page.waitForSelector(PANE_SAVE, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按「任務類型設定」面板沒開') })
  }
  /** 焦點在哪一列列尾的筆(讀屏名);不在列尾 = 它是什麼元素 */
  const pencilFocus = async () => {
    await focusStable(page)
    return page.evaluate(() => { const el = document.activeElement; return (el?.closest('[data-row-actions]') && el.getAttribute('aria-label')) || (el?.tagName.toLowerCase() ?? null) })
  }
  const PANE_X = `${PANE} button[data-dismiss]`
  const rPencil = {}
  await openPane(); await tap(PANE_X); rPencil.closed = await pencilFocus()
  await openPane(); await tap(PANE_NAME); await type(page, '2'); await tap(PANE_X)
  rPencil.asked = await has(`${OPEN} button:has-text("不儲存並關閉")`)
  await tap(`${OPEN} button:has-text("不儲存並關閉")`); rPencil.discarded = await pencilFocus()
  await openPane(); await tap(`${PANE} button[aria-label="刪除狀態"]`); await tap(`${OPEN} [data-slot="surface-footer"] button:has-text("刪除")`); rPencil.removed = await pencilFocus()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await paneStyle.evaluate((el) => el.remove())
  check('T-panel-focus', 'contract', '並排面板(任務類型設定,正在編輯「待驗收」):沒改過按面板的 × → 焦點回「待驗收」那一列的筆;改過按 × → 先問,「不儲存並關閉」→ 同一顆筆;刪掉這一列 → 下一列「已上線」的筆',
    rPencil.closed === '編輯「待驗收」' && rPencil.asked && rPencil.discarded === '編輯「待驗收」' && rPencil.removed === '編輯「已上線」', rPencil)

  // ═══ 邀請欄打錯 Email:字在欄位下方,不是瀏覽器自己的提示(BL-976)═══
  await view(page, 'story-invite-row', 'button')
  // invalid 不冒泡,捕獲階段收得到
  await page.evaluate(() => { window.__nativeInvalid = 0; document.addEventListener('invalid', () => { window.__nativeInvalid += 1 }, true) })
  await click(page, `${ROW} input[name="email"]`); await type(page, 'new.hire@')
  await click(page, `${ROW} button[type="submit"]`)
  const rFormat = { bad: await after(ROW), native: await page.evaluate(() => window.__nativeInvalid) }
  await click(page, `${ROW} input[name="email"]`); await press(page, 'End'); await type(page, 'acme.com')
  rFormat.editing = await after(ROW)
  await press(page, 'Enter')
  rFormat.sent = await toastSeen()
  rFormat.left = await filled(ROW)
  await press(page, 'Tab')
  rFormat.leaveBlank = await after(ROW)
  check('T-format', 'contract', '分享名單的邀請欄打錯 Email 按「邀請」→「Email 格式不正確」在欄位下方、焦點回那一欄、沒有 Toast、瀏覽器自己的驗證沒有插手;一改就消失;改對按 Enter → 跳 Toast、清空,離開空白的欄位不報錯',
    blocked(rFormat.bad, ['Email 格式不正確'], 'email') && rFormat.native === 0 && rFormat.editing.errors.length === 0
    && rFormat.sent && rFormat.left.length === 0 && rFormat.leaveBlank.errors.length === 0 && rFormat.leaveBlank.focus !== 'email', rFormat)

  return out
}

// 全程只開一個 context / page:沙箱參數 --single-process 下關掉 context 會把整個瀏覽器帶走(2026-10-01 實測,
// 第二個變體 newPage 就丟「browser has been closed」)。每個變體先導到 about:blank —— 新的 window,上一份 bundle 的全域不留。
async function runVariant(page, label, mutate, mutant = null, steps = runChecks) {
  const code = await bundle(mutate)
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, `main[data-mount="1"] ${formSel(CREATE)}`), watch = watchPage(page, pageErrors)
  try {
    const checks = await watch.judge(() => steps(page, mutant))
    return { label, checks }
  } finally {
    watch.dispose()
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(10)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    // 規則 2 × 滑鼠 / 鍵盤那幾列綠的時候也印量到的位移:讓人看得到「推了多少、這一下有沒有落在按鈕上」
    if (!c.pass || c.id.startsWith('R2d-')) console.log(`      ${c.pass ? '量到' : '實得'}:${JSON.stringify(c.detail)}`)
  }
}

const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(npm 別名與 CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (ids) => `\n✗ form-validation 契約:${ids.length} 條不符(${ids.join(' / ')})—— SSOT form-validation.spec.md 規則 1–8 / keyboard-model-canonical.md 兩節 / Toast`

let browser
const laneBrowsers = []
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  // hasTouch:R2d-touch 要點得了觸控(page.touchscreen);滑鼠與鍵盤照常
  const CONTEXT = { viewport: VIEWPORT, hasTouch: true }
  const page = await (await browser.newContext(CONTEXT)).newPage()
  const hookOverride = HOOK_OVERRIDE ? resolve(process.cwd(), HOOK_OVERRIDE) : null
  const rootLabel = SOURCE_ROOT === ROOT ? '本 repo' : SOURCE_ROOT
  if (!SELFTEST) {
    const result = await runVariant(page, `原始碼 = ${rootLabel}${hookOverride ? `,hook = ${hookOverride}` : ''}`, makeMutate(hookOverride, null))
    report(result)
    const red = result.checks.filter((c) => !c.pass)
    if (red.length) {
      console.log(verdictRedLine(redIds(result.checks)))
      process.exitCode = 1
    } else {
      console.log(`\n✓ form-validation 契約:${result.checks.length} 條全綠(規則 1 / 2 / 4 / 5 / 6 / 7 / 8 + 對話框 / 送出鈕焦點 / Toast + 對照列)`)
    }
  } else {
    const problems = []
    // 基準只在不分片或第 0 片跑(見 SHARD 的說明);其他片 contractIds = null
    let contractIds = null
    const covered = new Set()
    const RUN = (ONLY ? MUTANTS.filter((m) => ONLY.includes(m.id)) : MUTANTS)
      .filter((m) => !SHARD || MUTANTS.indexOf(m) % SHARD.n === SHARD.k)
    const notHere = onlyNotRunning({ only: ONLY, ids: MUTANTS.map((m) => m.id), shard: SHARD, shardOf: (id) => MUTANTS.findIndex((m) => m.id === id) % SHARD.n })
    if (notHere) throw new InstrumentError(notHere)
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗(跟基準同一片)
    if ((!SHARD || SHARD.k === 0) && !ONLY) problems.push(...await pageExceptionControl({ open: freshPage(() => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }), CONTEXT), go: (p, steps) => runVariant(p, '對照', makeMutate(hookOverride, null), null, steps) }))
    if (!RUN.length) throw new InstrumentError(`這一片沒有任何突變可跑(${process.argv.slice(2).join(' ')})—— 不得讀成通過`)
    // 每一趟彼此獨立:基準與突變排進同一個佇列,分 LANES 條 lane 並行跑(第一條 lane 沿用上面那個分頁),結果依佇列的順序回報
    const queue = [...(!SHARD || SHARD.k === 0 ? [null] : []), ...RUN]
    const results = new Array(queue.length)
    const lanePages = [page]
    for (let i = 1; i < Math.min(LANES, queue.length); i += 1) {
      const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
      laneBrowsers.push(b)
      lanePages.push(await (await b.newContext(CONTEXT)).newPage())
    }
    let next = 0
    let laneFailure = null
    const settled = await Promise.allSettled(lanePages.map(async (lanePage) => {
      // 任一條 lane 儀器失效就不再領新的突變(整趟本來就不能算通過),其他 lane 把手上那一個跑完再收
      for (let i = next++; i < queue.length && !laneFailure; i = next++) {
        const m = queue[i]
        const started = Date.now()
        try {
          results[i] = await runVariant(lanePage, m ? `突變 ${m.id}:${m.what}` : '現行原始碼(selftest 基準,必須全綠)', makeMutate(hookOverride, m), m)
          // 判定的明細最後才一起印;這一行當下就印,整趟被切掉時看得出跑到哪、哪一個特別久
          console.log(`· ${results.filter(Boolean).length}/${queue.length} ${m?.id ?? '基準'} ${Math.round((Date.now() - started) / 1000)} 秒`)
        } catch (error) {
          laneFailure ??= error
          throw error
        }
      }
    }))
    const rejected = settled.find((r) => r.status === 'rejected')
    if (rejected) throw rejected.reason
    for (const [i, m] of queue.entries()) {
      const result = results[i]
      report(result)
      const red = redIds(result.checks)
      if (!m) {
        contractIds = result.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
        if (red.length) {
          console.log(verdictRedLine(red))
          problems.push(`現行 hook 本身就紅(${red.join(' / ')}),突變的紅燈無法歸因`)
        }
        continue
      }
      const want = [...m.expectRed].sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (m.clean && red.length) problems.push(`${m.id}:乾淨對照紅了 [${red.join(', ')}] —— 環境本身就讓它紅,同環境那個突變的紅不算證據`)
      else if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      for (const id of red) covered.add(id)
    }
    // 分片時各片只看得到自己那幾個突變,改看宣告:每片都證明了自己的突變剛好紅 expectRed,合起來就是動態覆蓋
    const reds = SHARD ? new Set(MUTANTS.flatMap((m) => m.expectRed)) : covered
    const uncovered = (contractIds ?? []).filter((id) => !reds.has(id))
    if (ONLY) problems.push(`只跑了 --only 指名的 ${RUN.length} 個突變(除錯用):這一趟不算 selftest 通過`)
    else if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(SHARD
        ? `\n✓ selftest 第 ${SHARD.k + 1} / ${SHARD.n} 片:${RUN.length} 個對照組(共 ${MUTANTS.length} 個)各自剛好紅了該紅的列,對照列全程綠;${contractIds ? `契約 ${contractIds.length} 條都有突變宣告會讓它紅` : '基準與契約覆蓋在第 0 片驗'}`
        : `\n✓ selftest:${MUTANTS.filter((m) => !m.clean).length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 條全被覆蓋),對照列全程綠;${MUTANTS.filter((m) => m.clean).length} 個乾淨對照全綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof PageException) {
    console.error(productLine(error))
    process.exitCode = 1
  } else if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else {
    // 非預期例外:印出來並判紅,不往外丟 —— finally 的 closeBrowsersAtExit 可能結束行程,往外丟的例外會被吞掉(exit 0 = 假綠)
    console.error(error)
    process.exitCode = 1
  }
} finally {
  // 同時關、最多等 BROWSER_CLOSE_CAP_MS;關不掉就結束行程(--single-process 的 Chromium 常不理 Browser.close,
  // Playwright 每個瀏覽器等 30 秒才強制關 —— 以前依序關,收尾固定多等 60 / 90 秒;lib/launch-browser.mjs closeBrowsersAtExit)
  await closeBrowsersAtExit([...laneBrowsers, browser])
}
