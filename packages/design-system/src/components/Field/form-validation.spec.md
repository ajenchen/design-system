
# Form Validation 設計原則

> **本 spec = 跨表單的 validation 方法論 rules**(表單層級行為規範,適用於所有含 Field 元件的表單)。非 UI 元件 spec,不適用 Layout Family 分類(Dim 16 豁免)。
> 元件級 validation 視覺規格住在 `Field/field.spec.md`(Field wrapper chrome)+ 各 form control spec。

---

## 表單驗證原則

### Submit Button 狀態

| 情境 | 按鈕預設 | 何時啟用 | 何時停用 |
|---|---|---|---|
| **新建**(Create) | **不看填了沒、填對沒,一律 enabled** | — | — |
| **更新**(Update) | **disabled** | 使用者變更任何欄位(dirty) | 變更被還原回原值(pristine) |
| **需要填的欄位只有一個**,而且唯一擋住送出的原因是它沒有值(新建也算;這一列優先於「新建」) | **disabled** | 那個欄位有值 | 那個欄位沒有值(空白);格式、長度等其他條件一律不停用 |

新建不看填了沒、填對沒,一律 enabled——不讓使用者猜「為什麼按不了」。更新用 disabled 明確表達「沒改就不用存」,有變更才亮起來。

**需要填的欄位只有一個**(2026-11-17,上表第三列;例外:AI 決策卡恆可按,見 `../AgentPanel/agent-decision-card.spec.md`「步進」):
- **判準(兩條都要成立)**:① 需要填的欄位只有一個 —— 任何欄位控件都算(Field 家族,`field-controls.spec.md`);Switch / Slider 永遠有值,不會成為擋住送出的原因,不算;附件鈕、格式工具列不是在填資料,不算。② 唯一擋住送出的原因是它沒有值(格式、長度這類檢查不停用按鈕,不算進這一題,見下一條)。判準看性質,不看名稱(留言、回覆、對話輸入盒都只是例子),也不看送出鈕離欄位多近。
- **行為**:空白時停用;格式、長度等其他條件一律可按,按下時在欄位下方顯示錯誤(Field `error`,同下方「Submit 驗證」),不用 Toast。
- **寫法**:`useFormValidation({ soleRequiredField: '<那一欄>' })`,送出鈕照常接 `disabled={form.submitDisabled}`,不在各處手寫 `!value.trim()`。可與 `intent: 'update'` 並用(沒改或空白都停用)。
- **「沒有值」**= null / undefined / 只有空白的字串 / 空陣列(或每一項都沒有值)。控件拿值域內的某個值代表沒有值時(Rating 的 0 = 未評分,`../Rating/rating.spec.md`「邊界案例」),寫 `soleRequiredField: { name: 'rating', emptyValue: 0 }`;只收一個值、不收判斷式,否則格式檢查會混進停用條件。
- **為什麼**:只有一個輸入的地方,缺什麼一眼就知道,停用不會讓人猜「為什麼按不了」。user 2026-11-17 原話:「但若是合理理由的話，推論到永遠只有一個輸入的地方的情境，其實非常明確地可以知道到底缺什麼，用不著先點送出按鈕來試錯就可以很明確知道到底該填什麼了，換言之，此情境確實用 disable 也沒差？」原話只說可以停用;收成「空白時一律停用、格式與長度不停用」是【AI 推導】:前半免得同一種情境兩種做法,後半因為要按下去才能在欄位下方說清楚哪裡錯。整則原話與兩則追問逐字住 `governance/archive/2026-12-23-spec-moved/form-validation.md`。

**更新表單送出成功後也算「沒改」**(2026-10-01,AI 依上表「沒改就不用存」推導,待辦總帳 N69):剛送出的值成為新的比對基準 —— isDirty 回 false、送出鈕再度停用、Escape(規則 4)回到**已存的值**而不是存檔前的舊值;等待送出期間使用者又打的字,逐格重算 dirty。**新建表單不重設**:建立後 consumer 常要 `reset()` 回空白,繼續建下一筆。對照 Polaris Contextual Save Bar "Become visible when a form on the page has unsaved changes"(<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/internal-only/contextual-save-bar.mdx#L48-L51>)、Mantine `form.resetDirty(values)`(<https://github.com/mantinedev/mantine/blob/f38933cb4f1c534600f4ff59ee3ddbb4685a4bc4/apps/mantine.dev/src/pages/form/status.mdx#L106-L119>)、react-hook-form 的 `reset`(<https://github.com/react-hook-form/documentation/blob/3ac1fe0254947748d993cd4b1915fc5dea87ba8b/src/content/docs/useform/reset.mdx#L38>)。

**送出鈕的焦點**:送出中(`isSubmitting` → Button `loading`)、存檔後沒有改動(→ 停用)、送出後唯一的欄位變空(→ 停用),三種時候焦點都**留在送出鈕上**,不掉到 `<body>`(做法與規則:`ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」)。

### 驗證時機(Blur Validation)

所有 Field 統一使用 blur validation——使用者離開 field 時驗證，不在打字過程中即時驗證。

#### 尚未出錯的欄位

1. **Focus 中不顯示錯誤**——即使輸入內容不合法,focus 狀態不驗證、不顯示 error
2. **Blur 時驗證**——使用者離開 field 後才顯示 error。因為滑鼠按下 / 觸控點一下別的東西而離開時,**等這一下按完、click 已送出之後才驗**(按住連結 / 圖片拖曳不會有 click,改在瀏覽器取消按壓或拖曳結束時補驗):當場驗的話,錯誤那一行會在按下與放開之間長出來、把下方的按鈕推走,這一下就點空了。按到的是送出或重設 → 由它們接手;焦點回到這一格 → 不驗;鍵盤離開 → 立刻驗
3. **單行欄位在 `<form>` 裡按 Enter = 送出表單**,驗證全部欄位;多行是換行。就地編輯(InlineEdit / LinkInput / 表格格子)的 Enter 結算那一格,見各自規格
4. **Escape 取消**——回復原值，不觸發驗證。放在 Dialog / Sheet / Popover 裡時一下只收一層(規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」):
   - 控件自己的彈出層開著(可搜尋的 Select 清單、DatePicker 日曆)→ 只關彈出層,**不**回復欄位
   - 沒有彈出層、欄位改過 → 回復欄位,浮層不關;再按一下才關浮層
   - 欄位沒改過 → 直接關浮層
   - **沒有接 `useFormValidation` 的 `<Input>` 沒有「原值」可回復,Escape 直接關浮層** —— DS 自己的對話框 / 側板表單範例因此一律接 hook(結構示範與 test-only 夾具除外,清單見同一節)
   - 機制:`getInputProps` 在欄位改過時掛 `data-escape-layer`,浮層守門 `../../lib/overlay-escape.ts` 看到就把那一下留給欄位;欄位的 Escape 先問 `isEscapeForControl`

**為什麼 focus 中不報錯**:使用者可能才打到一半(例如 email 打了 `user@` 還沒打完),此時報錯是「提前判決」,打斷使用者思路。

#### 已出錯的欄位

5. **開始編輯時立即清除 error**——不論新輸入合法與否,只要欄位被編輯就移除 error 視覺,給使用者修正的空間
6. **Blur 時重新驗證**——離開欄位後重新判斷,如仍不合法則再次顯示 error

**為什麼不邊打邊重驗(onChange re-validation)**:逐字重驗太 aggressive——使用者才改了第一個字,error 又跳回來,感覺系統在「碎念」。清除 error 後等 blur 重驗,給使用者完整的修正空間。

### Submit 驗證

7. **Submit 驗證全部**——點擊 submit 時對所有欄位執行驗證(不依賴個別 field 的 blur 狀態)。**控件自己驗出的錯也算**:Input / Textarea 字數超過上限時,「超過上限 N 字」畫在欄位下方、焦點跳過去(規則 8);`validate` 已報錯的欄位以 `validate` 為準。什麼算超過、平常何時顯示、不用 hook 的表單怎麼自己比,住 `./field-controls.spec.md`「字數計數」
8. **Anchor 到第一個錯誤**——若有任何欄位出錯,scroll 並 focus 到**被送出的那張表單裡**的第一個錯誤欄位。「第一個」看畫面(DOM)順序,不看 `validate` 裡的宣告順序(同瀏覽器原生 `reportValidity`);同頁另一張表單的同名欄位不算;哪些控件定位得到見下方「v1 邊界」(b)。多次 submit 重試時,每次都先清掉這張表單上一次的錯誤(格式、字數、業務三種),再重新驗證全部欄位並重新計算「第一個錯誤」(rule 7 的自然結果),不保持上次 anchor 位置。捲動是平滑的;系統設「減少動態」時直接到位(`../../lib/scroll-behavior.ts`)
9. **Async / cross-field 驗證 defer 到 submit**——某些驗證無法在 blur 當下完成(如「名稱是否重複」需要 API 查詢、跨欄位邏輯如「結束日不得早於開始日」),這些在 submit 時統一判斷。若有錯誤,同樣 anchor 到第一個出錯欄位。

**停用、唯讀的欄位不驗**【AI 推導】:使用者改不了的欄位不能擋住送出。字數超過上限本來就只算可以編輯的框(`./field-controls.spec.md`「字數計數」);`validate` 由產品照同一條寫 —— hook 不知道畫面上哪一欄鎖著,`validate` 寫了的每一欄都會跑,所以鎖著的時候那一欄回 `undefined`:

```tsx
validate: { owner: (v) => (ownerLocked || v ? undefined : '請選擇負責人') }
```

鎖著的值真的不能用時,用下面的整張表單 `Alert` 說,不寫進那一欄。同方向:HTML 的[停用](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#attr-fe-disabled)與[唯讀](https://html.spec.whatwg.org/multipage/input.html#the-readonly-attribute)都不參與驗證("barred from constraint validation");react-hook-form 停用的欄位不驗([validateField.ts](https://github.com/react-hook-form/react-hook-form/blob/v7.80.0/src/logic/validateField.ts#L56));Angular 停用的控件不列入驗證([abstract_model.ts](https://github.com/angular/angular/blob/20.0.0/packages/forms/src/model/abstract_model.ts#L646))。後兩家的唯讀仍會驗,DS 跟 HTML:兩種都改不了,理由相同。

**Double-submit 防護**(規則 9 的配套,2026-07-05):`onSubmit` 進行中再按一次(連點按鈕 / 連按 Enter)一律忽略,否則同一筆會被建立兩次。送出中的狀態只看 `isSubmitting`(餵 Button `loading`;`submitDisabled` 同步為 true)。`onSubmit` 拋錯時先復位 `isSubmitting`、再把錯誤原樣拋出 —— 不吞錯,表單回到可以再送的狀態。

**整張表單送出失敗、說不出是哪一欄**(例:伺服器錯誤、沒有權限):在表單最上方放 `Alert`(`variant="error"`),不寫進任何一欄;表單太長、提示在畫面外時,把畫面捲到提示那裡【AI 推導】。hook 不代做:`onSubmit` 拋出的錯由使用端接住,放提示、捲動都在那裡寫。為什麼用 Alert 不用 Toast → `../Alert/alert.spec.md`「與 Toast / Notice 的分界」。

### 驗證分層

| 層級 | 負責者 | 時機 | 範例 |
|---|---|---|---|
| **格式驗證** | 表單的 `validate`(`useFormValidation` 或自己的表單層);元件自己驗的只有 LinkInput 的網址格式、Input / Textarea 超過字數上限 | blur | email 格式、URL 格式、必填檢查 |
| **業務驗證** | Form 層 / 應用層 | submit | 名稱不可重複(API)、跨欄位邏輯 |

兩者都透過 `error` prop / Field context 的 `invalid` 呈現,視覺上一致(紅框 + error message)。

### 可執行層:`useFormValidation`(2026-07-03,本 spec 的 executable arm)

上面 9 條規則就是 **`useFormValidation`** 的行為(`Field/use-form-validation.ts`,public export):接上就照這份規格走,**沒有參數可以改掉**。

**實作基礎**:react-hook-form,**完全包在裡面** —— consumer 不安裝、不 import、看不到它的 API(同 DataTable 包 TanStack、DatePicker 包 react-day-picker)。它管值、dirty 比對與錯誤的存放;驗證**時機**由本 hook 決定,它的 `mode` / `reValidateMode` 不外露。

```tsx
const form = useFormValidation({
  initialValues: { name: '', email: '' },
  intent: 'update',                         // 'create'(default)| 'update' → submitDisabled 規則
  validate: { email: (v) => !v.includes('@') ? 'Email 格式不正確' : undefined },  // 格式層(blur)
  onSubmit: async (values) => {             // 業務層(submit);回傳 field-keyed errors = 規則 9
    if (await nameTaken(values.name)) return { name: '名稱已存在' }
  },
})
<Field invalid={!!form.errors.name}>        {/* Field 層零耦合:一行接 context */}
  <FieldLabel>名稱</FieldLabel>
  <Input {...form.getInputProps('name')} />
  <FieldError>{form.errors.name}</FieldError>
</Field>
<Button type="submit" disabled={form.submitDisabled}>儲存</Button>
```

**`<form>` 裡有瀏覽器自己會驗的欄位**(例:`type="email"`)**時,`<form>` 加 `noValidate`**【AI 推導】:不加的話瀏覽器先跳它自己的提示、擋下送出,`handleSubmit` 不會跑,規則 7、8 的錯誤字與焦點都出不來。

| 功能(規則) | 實作位置 |
|---|---|
| Blur validation timing(1/2/6)+ Edit 清 error(5)+ Escape 回復(4)。回復到比對基準:掛載時的 `initialValues`,更新表單送出成功後 = 剛送出的值;回復後該欄算沒改過、錯誤清掉 | **`useFormValidation` 內建(不可配置)** |
| Submit 全驗 + anchor 第一個錯誤(7/8)+ 業務/async 錯誤同軌(9);字數超過上限(輸入元素的 `data-over-limit`)同算(7) | **`useFormValidation.handleSubmit` 內建** |
| Dirty tracking + Submit button 狀態(Create/Update;需要填的欄位只有一個 → `soleRequiredField`,空白時停用) | **`useFormValidation.submitDisabled`** |
| Double-submit 防護 + submit 進行中狀態(規則 9 配套) | **`useFormValidation.handleSubmit` 重入 guard + `isSubmitting`** |
| 更新表單送出成功 → 剛送出的值成為新基準(「Submit Button 狀態」段) | **`useFormValidation.handleSubmit` 成功路徑內建**(`reset(snapshot, { keepValues })` + 逐格重算) |
| Field error visual(紅框 + FieldError) | Field 元件 `invalid` context(既有,hook 不侵入) |

**v1 邊界**

(a) **哪些控件能接 `getInputProps`**:

| 控件 | 接法 |
|---|---|
| Input / Textarea / NumberInput / Select / Combobox / DatePicker / TimePicker / Rating / PeoplePicker | `{...form.getInputProps('<欄位>')}`,`onChange` 收 event 或裸值皆可。PeoplePicker 的值是 `PersonValue[]`,單選走 Select、多選走 Combobox 那一條(`../PeoplePicker/people-picker.spec.md`「放入表單」) |
| Checkbox / Switch(`onCheckedChange`) | 用 `setFieldValue` 自接 |
| **LinkInput** | **接不上**:連結狀態不渲 `<input>`,`getInputProps` 帶的 `name`、歸屬標記、Esc 層、handler 都到不了 —— 改過的值按 Esc 不回復,規則 8 也找不到它。要接上得先定它在連結狀態的欄位語意(待辦總帳 N85) |

- **接得上的條件**(第一列的控件都做到):consumer 的 `onKeyDown` / `onBlur` **先跑再走自己的**;`name` 與 `data-*` 轉到帶焦點的元素。
- **怎樣算離開欄位**(規則 2 只在這時驗):觸發欄位 + 它的彈出層算**同一個欄位**(`../../lib/composite-field-focus.ts`,待辦總帳 N83),打開時焦點搬進浮層不算離開。從觸發欄位離開、從彈出層直接離開(點空白處、直接點下一格、不可搜尋的 Select 開著按 Tab)、握著焦點的節點隨收起卸載,各算離開一次。
- **`getInputProps` 是一整組,覆寫其中的 handler 要轉呼叫原本那一支**:`const titleProps = form.getInputProps('title')`,再寫 `<Input {...titleProps} onKeyDown={(e) => { titleProps.onKeyDown(e); …自己的事 }} />`。只蓋掉 `onKeyDown` 不轉呼叫,規則 4 的回復就沒人做;浮層照常會關,不會困住使用者(`../../lib/overlay-escape.ts` 檔頭「宣告 ≠ 處理」)。

(b) **跳到第一個錯誤靠 `name` 找,只認這個 hook 實例自己的欄位**(`getInputProps` 在控件上掛 `data-form-validation`),不靠 `<form>`、也不靠 submit event —— 沒有 `<form>`、footer 按鈕寫 `onClick={() => form.handleSubmit()}` 的對話框同樣落在自己的欄位。

- **找得到帶這個 `name` 的元素** → focus + 捲到中間。除了原生輸入框與觸發欄位,Rating 是根節點(`../Rating/rating.spec.md`「放入 Field 的可組合性」),Select 是它的隱藏 `<input>`(`../Select/select.spec.md`「原生表單參與」段)。
- **找不到**:控件沒有帶 `name` 的元素就不移焦點、也不捲動,錯誤照樣由紅框 + FieldError 呈現。
- **沒走 `getInputProps`、自己寫 `name` 的控件**(Checkbox / Switch)→ 只在 submit event 所在的 `<form>` 裡找;沒有 `<form>` 可界定時,找整頁沒被其他表單標記的第一個同名元素。

(c) **不用 hook 也行**:Field 的 `invalid` 不綁任何表單引擎,consumer 可以全手動(`./field.spec.md`「定位」)。

---

## 設計哲學

四個決策的理由(規則在上面各段;有外部依據的是 (1),其餘是我們的做法):

- **(1) 離開欄位才驗,不邊打邊驗**:Carbon 指引同樣在離開欄位時驗(「should happen as soon as the field loses focus」,[forms pattern](https://www.carbondesignsystem.com/building-blocks/core/patterns/forms))。不跟 Ant Design 的預設(`validateTrigger` 是 `'onChange'`,[form/index.en-US.md#L91](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/form/index.en-US.md#L91)):才打到「user@」就跳錯,打斷思路。代價是打的當下看不到錯;邊打邊看得到的只有字數計數(`./field-controls.spec.md`「字數計數」,是提示、不是錯誤)。
- **(2) 出錯後改了就清、離開再驗**:「修改」是過程,「離開欄位」才是動作完成的界線;在界線上評斷一次,比每打一個字評斷一次尊重使用者。
- **(3) 新建一律可按、更新沒改就停用(Create always-enabled / Update disabled-until-dirty 不對稱)**:新建要填完才亮的話,第一次打開表單的人會困惑「為什麼按不了」,所以讓他按,按了再說明缺什麼;更新沒改就沒有東西可存,停用表達「等你改」。需要填的欄位只有一個時例外,理由見「Submit Button 狀態」。
- **(4) 格式在離開時驗、業務在送出時驗**:單看這一格就知道對錯的(email 格式、必填)離開就能判;要查 API 或跨欄位的(名稱重複、結束日 ≥ 開始日)如果離開就查,每換一格就打一次 API。兩種錯誤長相一樣,使用者不需要分辨是哪一種。

## 禁止事項

- ❌ 已出錯的欄位邊打邊重驗——改了就清、離開再驗(規則 5–6)
- ❌ 對 Create form 用 disabled-until-dirty Submit button——新建表單一律可按,按了 scroll-to-error(只有一個必填欄位時例外,見「Submit Button 狀態」第三列)
- ❌ 更新表單沒改也能按送出——沒改就停用
- ❌ 單看這一格就知道對錯的格式(email / 網址 / 必填)留到送出才打 API 驗——離開就驗
- ❌ 業務、非同步、跨欄位的條件在離開欄位時驗——送出才驗
- ❌ 依錯誤來源畫成不同樣子(離開時黃框、送出時紅框)——一律紅框 + 錯誤說明

## A11y 預設

Form validation 的 ARIA / 鍵盤行為(對齊 WCAG 3.3.1 Error Identification + 3.3.3 Error Suggestion):

- **錯誤怎麼接到控件**:`<FieldError>` 的 id 是 `{fieldId}-error`,控件經 Field context 自動接 `aria-invalid` + `aria-errormessage`;接線規則只住 `field.spec.md`「驗證與 aria 屬性」段。`aria-describedby` 留給說明文字,例外是 LinkInput 自己驗出的那行(`../LinkInput/link-input.spec.md`「錯誤說明」讀屏)與 Input / Textarea 超過字數上限那行:兩者也放進去,聚焦就念得到
- **錯誤怎麼念**:`<FieldError>` 是 `role="alert"`,字一出現讀屏就念;有字才渲染,不看 `Field.invalid`。不另設 `aria-live="polite"` 容器,跨欄位與非同步的錯誤也透過對應欄位的 `<FieldError>` 呈現
- **送出失敗**:焦點自動跳到第一個出錯的欄位(規則 8)
- **Submit 成功宣告**:送出成功 → Toast(WCAG 4.1.3 Status Messages;user 2026-10-01 逐字:「以上噎一律處理到完美，然後送出成功跳提示」):
  - **寫在哪**:`onSubmit` 的成功路徑呼叫 `toast({ variant, title })`;業務驗證回傳錯誤、或 `onSubmit` 拋錯時不跳。hook 不加 toast 選項,文案屬於 consumer
  - **長相與停多久**:`variant` 怎麼選、顯示多久只住 `../Toast/toast.spec.md`(檔頭 `variants` 各項的 `when`、「API」`duration`),不另傳 `duration`
  - **之後還要看得到的結果**(例:付款帳號已綁定):Toast 照跳,頁面上另外放 success 的 `Alert`(`../Alert/alert.spec.md`「與 Toast / Notice 的分界」)【AI 推導】
  - **讀屏**:由 `<Toaster />` 的 polite 朗讀區念(toast.spec.md「DS 自帶完整 announcer」),表單裡**不**自建 `role="status"`
  - **文案**:「名詞 + 已 + 動詞」,例「專案設定已儲存」「專案已建立」(Polaris "noun + verb",<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/internal-only/toast.mdx#L81-L88>;Carbon success notification "Confirm a task was completed as expected",<https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/notification/usage.mdx#L169>)
  - **送出成功就關閉的浮層表單**:先 `toast()` 再關。欄位等下次**打開**那一刻才 `reset()` —— 建立表單回到空白,更新表單回到最後存下的值;不在關閉當下清,收起動畫期間欄位才不會先閃掉【AI 推導】
  - **範例**:`field.stories.tsx` UpdateProjectSettingsForm / CreateProjectForm、`../Rating/rating.stories.tsx`「包在 Field 內」;送出就關閉的 `../Dialog/dialog.stories.tsx`「表單」、`../Sheet/sheet.stories.tsx`「建立新專案」「編輯成員詳情」、`../AgentPanel/agent-panel.stories.tsx` UrlRegistryDemo 的任務對話框
- **必填**:星號對讀屏隱藏,必填由控件的 `aria-required` 說(`./field.spec.md`「Required 星號」;角色不准用的例外見同檔「產品自己寫的控件怎麼接 aria-*」)
- **不只靠顏色**(WCAG 1.4.1):紅框之外一定有 `<FieldError>` 的字;輸入框裡**不**放錯誤圖示(`field-controls.spec.md`「禁止事項」)

**空值 / Loading(明文 N/A)**:本 spec 只管驗證時機;空值與讀取中的樣子見 `field-controls.spec.md`「null / undefined 值」「Loading state」段。

## 相關

- `field.spec.md` — Field wrapper 的 error 視覺 chrome(紅框 + error message slot)
- `field-controls.spec.md` — form control 共用 state(disabled / readonly / invalid)
- `../Input/input.spec.md` — `aria-required` / `aria-invalid` 實作端(input.tsx)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `combobox.spec.md`
- `date-picker.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `link-input.spec.md`
- `select.spec.md`
- `textarea.spec.md`
- `time-picker.spec.md`
