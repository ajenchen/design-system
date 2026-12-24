# SelectMenu「不限」選項設計原則(多選清單最上面那一列;獨立 SSOT)

> **本 spec 是 SelectMenu「不限」選項的獨立 SSOT**;清單的其餘規則(定位 / 架構 / 搜尋關鍵字 / 遠端搜尋 / Empty / Loading / A11y …)住 `./select-menu.spec.md`。程式碼:出現條件與兩條開發模式警告 = `select-menu-unrestricted.ts`,互斥 / 全選分母 = `select-menu.tsx`(`handleSelect` / `handleSelectAll`)。修前經過與實測 → `governance/archive/2026-12-23-spec-moved/select-menu-unrestricted.md`。
>
> **Layout Family**:同 `select-menu.spec.md`(composite / multi-section);本檔不另立 family。

## 「不限」選項(2026-09-18 AI 建議、user 採納:原話「照你建議開工」,登記簿 UD-H17)

多選可以在清單最上面加一列「不限」。**`unrestricted` 預設關**,由消費端自行開啟
(形狀比照同檔 `creatable` + `createLabel`:opt-in boolean + 另一個 label prop)。

### 「不限」不是「全選」——這是整段的核心

| | 全選按鈕 | 「不限」 |
|---|---|---|
| 意思 | **現在清單上這幾個** | **不設限**,涵蓋現在與**以後新增**的選項 |
| 存進去的值 | 每一個具體選項的值 | **一個獨立的保留值**,不展開成具體選項 |
| 使用者手動勾滿時 | 就是勾滿,**不會**自動變成「不限」 | — |
| 按「取消全選」之後 | 變成空的(停用而已選的留著),**不會**自動勾「不限」 | — |

**這兩件事不可互相取代**:一個報表篩選若存的是「當下這 5 個地區」,明年多一個地區時它不會涵蓋;
存「不限」才會。反過來,若使用者真的只要這 5 個,就不該被偷偷升格成「不限」。

### 何時該開 / 何時不該開

| 選單在做什麼 | 開不開 | 例 |
|---|---|---|
| 代表一種**限制條件**,「不設限」有意義,而且要涵蓋以後新增的選項 | 開 | 報表篩選的地區 / 類別 / 狀態、權限條件、通知範圍 |
| **挑具體標的** | 不開:那裡「不限」不是一個值 | 要附加哪幾個檔案、把誰加進這個團隊、搬到哪個資料夾 |

開了但一個一般選項都沒有 = 這個選單根本不給選,設定有問題(開發模式會警告;遠端搜尋除外)。`unrestrictedValue` 跟某個選項的 `value` 撞名也會警告:兩列會一起亮、選錯。

### 位置與結構

- `CommandGroup` 包成**清單的第一組**;分隔線由 `CommandGroup` 自己的規則畫在**下一組的頂端**
  (`../Command/command.tsx#CommandGroup`;判準 owner `../../patterns/element-anatomy/item-anatomy.spec.md`
  「Group auto-separation」)。**不插 Separator、不寫新 CSS。**
- 結構先例是同檔下方的**可建立列**:同樣無標題、單獨一列、自成一組,只是它在最下面。
- ❌ **不得用 `MenuGroup`**:這一列**是選項**,要點得到、鍵盤上下鍵走得到;`MenuGroup` 的列不經 cmdk 註冊
  (那正是訊息列選它的理由,見 `../Command/command.tsx#CommandEmpty`),放這裡會變成鍵盤走不到的孤兒,
  而且它的相鄰線用 `[&+&]`(同 class 相鄰)也對不上 `CommandGroup`。

### 出現條件

兩條各自獨立的規則。

**(a) 三種訊息列的情境一律不出現** —— 載入中 / 清單真的沒東西 / 遠端還沒打字
(user 原話:「這三種狀態有需要出現不限的選項嗎？應該不用出現吧？」)。

**(b) 搜尋時跟一般選項一樣照關鍵字配對** —— user 2026-09-18 原話:「如果要可以搜得到,不是應該
遠端和非遠端都搜得到嗎?但前提是關鍵字要有配對到吧?然後遠端搜尋的話,應該要等結果都回傳回來了
才一起跟其他一般選項同時秀出?」落地:

| 模式 | 誰負責比對 |
|---|---|
| 本機、浮層內搜尋框(cmdk `shouldFilter=true`)| **照渲染出來,交給 cmdk**,用 `value` + `keywords` 比,跟其他選項同一套規則 |
| 本機、搜尋字在觸發欄位(cmdk 不過濾,清單由 SelectMenu 依受控 `search` 過濾)| 跟同一份清單的一般選項**同一條** `labelMatchesSearch`(`./select-menu.spec.md`「遠端搜尋」段首的本機過濾規則)|
| 遠端(cmdk 不過濾)| 自己呼叫本機過濾用的**同一支** `commandFilter`(`../Command/command-search.tsx`:去掉頭尾空白 + cmdk 的 `defaultFilter`)比一次;「等結果回傳」由 `!optionsLoading` 保證 |

❌ **不得用兩套比對規則**:同一個字在本機與遠端清單會有不同結果。

❌ **不用 `forceMount`**:cmdk 的訊息列只在「筆數 = 0」時渲。「不限」照一般列註冊(本機)、只在配對到時才渲染(遠端),「沒有選項」該出現時就出得來;`forceMount` 會讓它不計入筆數,變成「不限 + 沒有選項」同時出現。

遠端搜尋時伺服器回 0 筆、但查詢配對到「不限」→ 清單只列「不限」,不出「沒有選項」:查詢確實命中了它。

### 互斥(三條)

1. 勾「不限」→ 清掉所有一般選項(值只剩「不限」)
2. 勾任一一般選項 → 取消「不限」
3. 取消「不限」→ 回到**未選**(不還原上一批)

互斥寫在 `handleSelect` 一處。另外三條會改值的路不必再處理:欄位 Tag 的 ×(「不限」不渲成 Tag,沒有它的 ×)、一鍵清空(整個清成空陣列)、關鍵字空白時按 `Backspace`(刪最後一個值;只選「不限」時結果就是未選,`./select-menu.spec.md`「A11y 預設」)。

### 全選按鈕

「不限」**不進**「可選選項」(它不是來自 options),全選狀態只看一般選項。按全選前先把「不限」濾掉再交給 `applySelectAll`(`../../lib/multi-select-ordering.ts`,語意 =「保留既有 + 追加未選」),不濾的話「不限」會跟全部一般選項並存。

- ❌ **不得為此修改 `applySelectAll`**:它是通用排序規則,別的使用者也在吃。
- ❌ **不得把「不限」塞進 options 陣列**:全選狀態的分母會多一個永遠勾不滿的東西,按鈕的字永遠停在「全選」、按第二次沒反應。
- **任何「算有幾個選項 / 是不是全選了」的東西都要排除這一列**,判準是它身上的結構記號 `data-unrestricted`,**不是**比對 `unrestrictedValue` 的字串 —— 那是消費端可改的 prop。

### 欄位顯示

- 一般選項一律 Tag(只選一個也是)
- **只選「不限」時不渲 Tag**,走**一般已填值**那條純文字路徑:與 placeholder 同一顆 span、同一個字級(`fieldDisplayTextClass`)、同一個位置,**唯一差別是不套 `fieldEmptyColorClass` 那層灰** —— 與單選欄位相同
- **欄位的左內距是標準的 `--field-px`,不是 tagPadding**:tagPadding 只在有 Tag 時才套用(`../Field/field-controls.spec.md`「Select 顯示模式」),而「只選『不限』」正是值非空、但不渲 Tag。
  ❌「要不要縮內距」與「要不要渲 Tag」不得各寫各的:**每條路徑只准有一個判斷式**(`hasTags`),否則字會掉到 4px(2026-09-18 user 抓到)
- 三條路徑都要一致:可編輯 / 唯讀 / 檢視(不分裝置,`../Combobox/combobox.spec.md`「單一路徑(不分裝置)」)
- 欄位上的文字與選單那一列**同一個來源**(`unrestrictedLabel`)
- 名稱放不下時**單行截斷、滑過看全文**,可編輯 / 唯讀 / 停用 / 檢視都一樣(`../Tooltip/tooltip.spec.md`「何時用」;跟單選欄位同一種做法,
  怎麼量住 `../../patterns/element-anatomy/truncated-text.spec.md`「消費者變異點」);清單開著時不出
- 有一鍵清空的欄位,只選「不限」時照常有;清單開著按它,反白回第一列 —— 第一列就是「不限」本身,接著按 `Enter` 會選回「不限」
  (跟打開一個空欄位一致,照實記錄;要跳過它是一條新的產品規則,不在這裡訂。`./select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」)
- **欄位內有搜尋框時**(Combobox `searchable` + `searchIn='trigger'`),「不限」是純文字、沒有框,照**單選欄位的讓位做法**;有框的 Tag / 頭像才留在原位、搜尋框接在後面:

  | 欄位 | 「不限」 |
  |---|---|
  | 關著 | 一般已填值的黑字,**與不可搜尋的「不限」長得一樣**:字級、位置、顏色、長標籤的截斷點、依內容寬時的欄寬都相同 |
  | 打開、還沒打字 | 同一個位置的**灰色提示**、讀屏略過;插入點在 `--field-px` 那條線 |
  | 打字 | **一打字就讓位**,打的字從那條線開始;字刪光提示回來 |

  - **讓位不改欄寬、不改欄高**:「不限」原本的寬留在搜尋框那一格。依內容寬(`width="hug"`)的欄位,打的字沒超過「不限」之前欄寬不變,超過才跟著字長;換行模式打長字也不會擠出第二列。
  - 依據(DS 內部一致性,user 2026-10-06「應該是要確保我們DS自身有一致性才對」):欄位上**用文字畫的值**一碰到打字就讓位,Select 單選與 PeoplePicker 單人、多人只選 1 位(`../PeoplePicker/people-picker.spec.md` §B、§C)都是這一條;提示字公式同檔 §E「規則一句話」。user 2026-09-18 訂「不限」長相時的原話「反正其當下的樣式跟select的field control應該是一樣的」講的是當時還不會與欄位內搜尋框同時出現的長相;延伸到打字時是 AI 推導。
  - 實作 `../Combobox/combobox.tsx`(搜尋框那一格疊一層字、「讓位的值留下的寬」)。

### 英文用字

程式與英文標籤**避開 `Any`**:篩選運算子 `has_any_of`(`../DataTable/filter-operators.ts` `FILTER_OPERATOR_DEFAULT_LABELS.operatorHasAnyOf`「含其中之一」)的英文候選裡有 `Any` / `is any of`(待 user 選一家,BL-128),而那個篩選面板用的正是本元件,會同畫面撞名。

### 單選不提供

單選本來就互斥,「不限」在那裡就是一個普通選項,消費端在選項清單第一筆自己放一個即可,元件不需支援。

### 機械強制

這幾件事都會**靜默**壞掉(擺錯位置只會看起來像第一個選項,互斥壞掉會生出「不限 + 三個選項」這種看起來合理的矛盾值),所以各有閘;對照組寫在各閘檔頭。

| 閘(`scripts/gates/browser/`)| 驗什麼 |
|---|---|
| `unrestricted-option-invariant.mjs` | 自成一組排最上 + 分隔線畫在下一組、互斥三條、欄位三條路徑都是純文字且與一般填值同左緣不同色、三態訊息列不受影響 |
| `select-all-footer-invariant.mjs` | 全選按鈕的字與勾選狀態綁死,分母已排除「不限」列 |
| `field-text-left-edge-invariant.mjs` | 全庫欄位的水平內距是標準 `--field-px`;每則 story 量到的欄位數不少於 `scripts/data/field-text-left-edge-inventory.json` |
| `searchable-field-keys-invariant.mjs` | 只選「不限」× 欄位內搜尋框:上表三種狀態、讓位不改欄寬欄高、`Backspace` 刪掉「不限」、一鍵清空後反白落在「不限」那一列 |


---

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `select-menu.spec.md`
