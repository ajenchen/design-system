# FieldGroup 設計原則(field 的分節)

> **本檔是 FieldGroup(多 Field 垂直堆疊)的規格**。Field 本身的結構、Orientation(標籤放上面還是左邊)與閱讀情境(範圍 = 最外層 FieldGroup)住 `./field.spec.md`;程式碼對應 `field.tsx` 的 `FieldGroup`。
>
> **Layout Family**:同 `field.spec.md`(不屬於 4-Family Model 的 element layout families,是 form composition pattern);本檔不另立 family。

## FieldGroup — 多 Field 垂直堆疊

```tsx
<FieldGroup orientation="horizontal">
  <Field><FieldLabel>姓名</FieldLabel><Input /></Field>
  <Field><FieldLabel>Email</FieldLabel><Input /></Field>
  <Field><FieldLabel>訂閱通知</FieldLabel><Switch /></Field>
  <Field><FieldLabel>小字體</FieldLabel><Switch /></Field>
</FieldGroup>
```

**同一組欄位預設同一種方向(建議,不強制、不加閘)**:一組裡的欄位都用同一種 `orientation`,有合理理由才混搭(什麼算合理理由沒有清單);DS 自己的範例一律同一方向。整組同一種方向寫在組上就好(`<FieldGroup orientation="horizontal">`),單一 Field 自己寫的優先。user 2026-11-27 原話:「因爲那是你沒經過我同意自己生的啊，我還是建議預設應該同一種方向，有合理理由才混搭」、「不要強制，我們這邊就是建議且預設如此，然後我們也不該生成非建議的範例吧？這是範例產生的規範吧？ds有說吧？」。

**欄位垂直間距 = `--layout-space-loose`,不開放 per-instance 選檔。** 標準密度 16、寬鬆密度 24;`FieldGroup` 直接吃這個 token,**沒有 `gap` prop**。

- **為什麼是 loose**:`tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」表把「**form fields stack(parallel inputs)**」列為「跨範疇 + parallel / independent」的例子 → 規則 3。
- **想鬆一點或緊一點** → 整塊區域的密度一起調。表單間距是系統級設定,不是每個表單各自挑一檔(AI 建議,user 2026-09-12 採納:「照你建議並確保整個 ds 都有 ssot,不要有任何偏移」)。
- **閱讀情境(組裡有就地編輯)也是 `loose`**,沒有例外。user 2026-11-28 否定過「就地編輯改 tight」:「這個是 field 欸，我哪有說要動這個原則？這個按照我們SSOT不是本來就是 loose嗎？為何這裡有特例？」。
- **行事曆事件詳情的欄與欄是 `tight`,但不是本條的例外**:那是 Calendar 自己的客製(`../Calendar/calendar.spec.md`「事件詳情浮層」外殼;那裡另開版面間距大檔),不套回 FieldGroup。user 2026-11-28(逐字節錄):「…目前這樣的設計是針對行事曆詳情內容去設計的，且該內容還有套上客製化的layout space 模式，因此不是一個通用的範例，行事曆詳情確實是我確認也覺得沒問題的…」。

**退役紀錄**:`gap?: 'compact' | 'normal' | 'loose'` 已在 2026-09-12 拿掉,不要加回來 —— 三檔是寫死的數字、不跟著密度變,全庫 33 個用法只有 2 個傳過;shadcn 的 `FieldGroup` 也沒有這個參數,間距由元件固定([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L44))。盤點、出處更正與撤回 tight 的經過逐字住 `governance/archive/2026-12-23-spec-moved/field-group.md`。

### 標籤欄寬

**同一張表單的水平欄位,標籤欄一律等寬**:每一列的值從同一條線開始,才掃得過去(硬規則 2026-06-10;查無 user 原話,AI 推導,BL-269)。放進同一個 `FieldGroup` 就等寬;2026-12-24 起不用自己填寬度,**寬由最長的那個標籤決定**:

| 組的 `labelWidth` | 標籤欄 |
|---|---|
| 不寫(預設) | 整組等寬 = 最長的那個標籤。換語言、換字級跟著重排,不用填數字 |
| `"fit-content(上限)"` | 同上,最寬到上限,更長的標籤換行 |
| 數字(px)或長度字串 | 就是那個寬 |

- **組本身沒有上限**:要不要上限看值那一欄需要多寬,由用的地方從自己的內容算(例:`../Calendar/calendar.spec.md`「事件詳情浮層」標籤欄多寬)。
- **標籤太長一律換行,不截成「…」**(`./field.spec.md`「Field 次要 action 的預留位置」「標籤行」列)。拆不開的長字(德文複合字)在字中間斷;要斷在好讀的地方,在翻譯字串裡放軟連字號(U+00AD)。換行後怎麼跟值對齊見 `./field.spec.md`「Horizontal 模式 label 垂直對齊」。
- **欄位要直接放在組裡**,才接得到這條線。巢狀的 FieldGroup 也接得到,前提是外層自己也直接放著欄位;外層只放組時,各組各算各的。外層寫死的寬(上表第三列)往內傳:內層沒寫就用外層的,內層自己寫的優先;從組裡打開的對話框、面板不收(同「方向由組往下帶」)。中間多包一層 `div`:方向照樣帶進去,但上下沒有間距,沒寫死寬時每一欄還各算各的寬;一次放好幾欄用 `<>…</>`。
- **有一個自己寫了排法或寬,整組就照一般直欄**:位置與大小照它寫的,標籤各算各的寬;要對齊就寫死 `labelWidth`。看的是組、每一列、組裡其他東西(按鈕、連結、區塊)自己寫的 `className` 與 `style`,含斷點,也含寫在產品自己 CSS 檔裡的 class。組裡有撐滿高度的欄位(`data-field-fill`)也一樣。
- **這些寫法不影響對齊**:顏色、邊框、圓角、內距、上下間隔、`w-full`、`max-w-full`、`min-w-0`、`relative`、`hidden`;組另外可以寫 `gap-*`、`w-80`、`max-w-[400px]`;其他東西另外可以寫 `self-start` / `self-center` / `self-end`(不帶斷點)與自己裡面的排法(`flex`、`justify-end` …)。清單住 `field-columns.ts`,只列確定不影響的;沒列到的一律當成自己排,因為少對齊一組不會弄壞版面,反過來會(0.1.0-beta.168)。
- 單一 Field 自己寫的 `labelWidth` 只管那一列(寫 `"auto"` = 跟自己的標籤一樣寬)。群組與單一 Field 同一個名字,因為管的是同一個值【AI 推導 2026-11-15】;舊名 `horizontalLabelWidth` 已移除(`ds-canonical/references/props-naming.md`「相容政策」)。
- 機制:純 CSS(`./field.css`「標籤欄」,subgrid),不用 JS 量寬。包在產品元件裡的行內樣式,由 `field-columns.ts` 掛上之後看 DOM 補記號,之後改了也跟著;樣式檔的 `:has()` 不認行內樣式(`[style*=…]`):有一條在,頁面上每改一次行內樣式瀏覽器就回頭重查。伺服器先畫好的頁面,那一組的 HTML 暫時帶一段同樣意思的樣式,React 接手後拿掉,接手前後畫面不跳。
- **出處**:AI 建議(BL-1056),user 2026-12-24 看過前後圖:「1，2，3確認是最佳實務就照你建議」(1 = 本節)。最佳實務:React Spectrum 的表單把標籤放旁邊時,標籤欄是 `auto`,整張表單共用一條(`side: ['[label] auto', '[field] 1fr']`,<https://unpkg.com/@react-spectrum/s2@1.9.0/src/Form.tsx>);Elastic EUI 說明清單的欄式是 `minmax(auto, max-content)`(<https://unpkg.com/@elastic/eui@124.1.0/es/components/description_list/description_list.styles.js>)。兩家的共用層都沒有上限數字。

### 方向由組往下帶

`FieldGroup orientation` 設一次,整組都用這一種水平 / 垂直(同單一 Field 的參數名與值):單一 Field 自己寫的優先;內層的 FieldGroup 沒寫就沿用外層;都沒寫 = `vertical`。從組裡打開的對話框、面板是另一張表單,不跟著變(同區域尺寸,`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「沒寫 size 時由區域給」)。用途:欄位不是同一個人寫的時候也排成同一種,例:行事曆詳情裡產品自己加的欄位(`eventDetail.renderExtra`)不用寫就跟著標籤在左。

- **出處**:AI 建議(BL-1056),user 2026-12-24:「1，2，3確認是最佳實務就照你建議」(2 = 本節)。最佳實務:React Spectrum 的 `labelPosition` 設在 Form、往下帶給每個欄位,欄位自己寫的優先(`FormContext` / `useFormProps`,<https://unpkg.com/@react-spectrum/s2@1.9.0/src/Form.tsx>);Ant Design 的 `layout` 設在 Form,單一 `Form.Item` 可以自己改(<https://unpkg.com/antd@6.7.5/es/form/Form.d.ts>、<https://unpkg.com/antd@6.7.5/es/form/FormItem/index.d.ts>);PatternFly 的 `isHorizontal` 設在 Form(<https://unpkg.com/@patternfly/react-core@6.7.0/dist/js/components/Form/Form.d.ts>)。

## 表單寬度不歸 FieldGroup(2026-12-16,BL-586)

FieldGroup 只管欄位之間的間距與水平排版的 label 欄寬,**不管整個表單多寬**:表單放在頁面主區、右側面板這類內容區、要最大寬時,外面包 `WidthContainer`(`../WidthContainer/width-container.spec.md`;最大寬由使用端給數字、區塊夠寬時置中、窄了兩側固定 loose),不在 FieldGroup 的 `className` 或外層 div 寫 `max-w-*` / `w-*`。浮層(Dialog / Sheet / Popover)裡的表單照舊填滿浮層 body。決策出處(user 2026-12-16 採納決策頁「一:掛在內容區那一層,不加在 FieldGroup」)與完整規則只住該檔。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `field-control-group.spec.md`
- `field.spec.md`
- `layoutSpace.spec.md`
- `width-container.spec.md`
