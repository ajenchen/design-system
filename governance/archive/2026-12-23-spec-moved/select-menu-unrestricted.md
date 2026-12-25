# select-menu-unrestricted.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/SelectMenu/select-menu-unrestricted.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「不限」怎麼比對、筆數與訊息列的實測

規則留在 `select-menu-unrestricted.spec.md`「出現條件」。

| 模式 | 誰負責比對 |
|---|---|
| 本機、浮層內搜尋框(cmdk `shouldFilter=true`)| **照渲染出來,交給 cmdk**,用 `value` + `keywords` 比,跟其他選項同一套規則 |
| 本機、搜尋字在觸發欄位(cmdk 不過濾,清單由本元件依受控 `search` 過濾)| 跟同一份清單的一般選項**同一條** `labelMatchesSearch`(見 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「遠端搜尋」段首的本機過濾規則);2026-09-30 前這一種被當成「cmdk 在過濾」而整列不比對 —— 打「fo」清單出現「不限、Food」、反白在「不限」,`Enter` 就把「不限」取消了(實測) |
| 遠端(`shouldFilter=false`,cmdk 不過濾)| 自己呼叫 cmdk 公開匯出的**同一支** `defaultFilter` 比一次;「等結果回傳」由 `!optionsLoading` 保證 |

❌ **不得用兩套比對規則**:本機一套、遠端另一套會讓同一個字在兩種清單有不同結果。
cmdk 的 `defaultFilter` 是公開匯出(`node_modules/cmdk` 的 `exports`),直接消費它。
實測它對中文正常:查「不限」0.9 / 「不」0.891 / 「限」0.17 / 「zzz」0。

⚠️ **筆數與訊息列的相容性**:cmdk 的訊息列只在「筆數 = 0」時渲
(`node_modules/cmdk`:`P(u => u.filtered.count === 0) ? <div cmdk-empty> : null`)。
本機模式「不限」是會被註冊也會被過濾的普通列,筆數自然正確;遠端模式不過濾,但它只在配對到時
才渲染,所以「沒有選項」該出現時仍出得來。**兩邊都不需要 `forceMount`** ——
那會讓它不計入筆數,反而造成「不限 + 沒有選項」同時出現。

## 全選分母與欄位左緣的修前實測

規則留在 `select-menu-unrestricted.spec.md`「欄位顯示」。

**任何「算有幾個選項 / 是不是全選了」的東西都要排除這一列**,判準是它身上的結構記號
`data-unrestricted`,**不是**比對 `unrestrictedValue` 的字串 —— 那是消費端可改的 prop,
拿字串當判準等於把判準交給呼叫端。2026-09-18 實測:`scripts/gates/browser/select-all-footer-invariant.mjs`
沒排除時當場誤判成「全選狀態沒變標籤卻變了」(勾選數 1→5、選項數 6、`已全選` 恆 false)。

- **只選「不限」時不渲 Tag**,走**一般已填值**那條純文字路徑:與 placeholder 同一顆 span、
  同一個字級(`fieldDisplayTextClass`)、同一個位置,**唯一差別是不套 `fieldEmptyColorClass` 那層灰**
  —— 與單選欄位的寫法完全相同(`packages/design-system/src/components/Select/select.tsx` `CustomSelectTriggerContent` 純文字那一支 `!value && 'text-fg-muted'`)
- **欄位的左內距必須是標準的 `--field-px`,不是 tagPadding**。依據逐字在
  `packages/design-system/src/components/Field/field-controls.spec.md`「Select 顯示模式」:「tagPadding 只在有 Tag 時才套用。Placeholder/空值狀態
  使用 fieldWrapper 的標準 `--field-px`(`px-[var(--field-px)]`)padding」。
  tagPadding(`fieldTagInsetX`)的理由是**讓 Tag 四邊等距**(`packages/design-system/src/components/Tag/tag.spec.md`「圓角與間距」
  + `field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」),跟文字無關 —— 欄位裡沒有 Tag 時本來就不該套。
  「只選『不限』」正是這條規則涵蓋的情形:值非空、但不渲 Tag。
  做法:「要不要縮內距」與「要不要渲 Tag」**每條路徑只准有一個判斷式**(`hasTags`),
  內距與渲染都吃它。
  ❌ **不得讓兩者各寫各的**:2026-09-18 user 抓到「不限」的字掉到 4px(md 標準值是 13px,少 9px),
  根因就是 readonly 路徑看 `hasTags`、可編輯路徑看 `value.length > 0`,新增「值非空但不渲 Tag」
  這第三種狀態時只改到渲染那一側。閘 `scripts/gates/browser/field-text-left-edge-invariant.mjs` 全庫機械強制
  (把判斷式改回舊寫法,它會指名這一格說「量到 4px,應為 13px」)。
- 三條路徑都要一致:可編輯 / 唯讀 / 檢視(Combobox 的原生觸控路徑 2026-09-18 已移除,`packages/design-system/src/components/Combobox/combobox.spec.md`「單一路徑(不分裝置)」)

## 欄位內有搜尋框時改成讓位的經過

規則留在 `select-menu-unrestricted.spec.md`「欄位顯示」。

- **欄位內有搜尋框時**(Combobox `searchable` + `searchIn='trigger'`;2026-10-07 待辦總帳 K4):「不限」照**單選欄位的讓位做法**顯示 ——
  關著 = 上面那條一般已填值的黑字(同字級、同位置、同色,**與不可搜尋的「不限」長得一樣**:標籤短、欄位填滿寬時逐像素相同;
  長標籤在窄欄位的截斷點、依內容寬時的欄寬也與不可搜尋的相同 —— 2026-10-07 前「不限」與搜尋框分兩格,長標籤少 6px 就開始省略、依內容寬多 8px);
  打開還沒打字 = 同一個位置的**灰色提示**、讀屏略過,插入點在 `--field-px` 那條線;**一打字就讓位**,打的字從那條線開始;字刪光提示回來;
  換行模式打長字時欄高不變(值與關鍵字不並排,不會擠出第二列)。**讓位不改欄寬**:「不限」讓位後,它原本的寬留在搜尋框那一格(看不見的量尺)——
  依內容寬(`width="hug"`)的欄位打開、打的字沒超過「不限」之前欄寬都不變,超過才跟著字長;填滿寬的欄位看不出差別
  (`packages/design-system/src/components/Combobox/combobox.tsx` 搜尋框那一格「讓位的值留下的寬」;與 PeoplePicker 多人 1 位的名字同一條,`packages/design-system/src/components/PeoplePicker/people-picker.spec.md` §C)。
  依據(DS 內部一致性,user 2026-10-06「應該是要確保我們DS自身有一致性才對」):欄位上**用文字畫的值**一碰到打字就讓位 —— Select 單選
  (`packages/design-system/src/components/Select/select.tsx` `showSelectedOverlay`)、PeoplePicker 單人與多人只選 1 位(`packages/design-system/src/components/PeoplePicker/people-picker.spec.md` §B、§C);
  「不限」是純文字、沒有框,所以跟它們同一條;有框的 Tag / 頭像才留在原位、搜尋框接在後面。提示字公式 `people-picker.spec.md` §E「規則一句話」
  (看不到有框的值 → 顯示已選值的名字)。2026-10-01 起曾畫成「不限 fo」(值與關鍵字同字級同色、只隔 4px;`packages/design-system/src/components/Combobox/combobox.spec.md`
  「邊界案例」Empty 那一列的括號),查不到 user 看過或同意的紀錄,依上面的規則更正。user 2026-09-18 訂「不限」長相時的原話
  「反正其當下的樣式跟select的field control應該是一樣的」講的是當時(還不會與欄位內搜尋框同時出現);延伸到「打字時也跟 Select 一樣」是 AI 推導。
  實作 `packages/design-system/src/components/Combobox/combobox.tsx`(搜尋框那一格疊一層字;Backspace 刪掉「不限」見上方「互斥」)。

## 四支瀏覽器檢查的對照組

規則留在 `select-menu-unrestricted.spec.md`「機械強制」。

上面四件事都會**靜默**壞掉(擺錯位置只會看起來像第一個選項、互斥壞掉會生出「不限 + 三個選項」
這種畫面上完全合理的矛盾值),所以四條都有閘:

| 閘 | 驗什麼 | 對照組 |
|---|---|---|
| `scripts/gates/browser/unrestricted-option-invariant.mjs` | 自成一組排最上 + 分隔線畫在下一組、互斥三條、欄位三條路徑(編輯 / 唯讀 / 檢視)都是純文字且與一般填值同左緣不同色、三態訊息列不受影響 | 四件事各弄壞一次,**每條各自都要被抓到**(只看「有沒有紅」會讓一條掩護其他三條) |
| `scripts/gates/browser/select-all-footer-invariant.mjs` | 全選按鈕的字與勾選狀態綁死時,分母已排除「不限」列 | `--selftest-unrestricted` 拔掉 `data-unrestricted` 記號,必須紅 |
| `scripts/gates/browser/field-text-left-edge-invariant.mjs` | **全庫**:欄位的水平內距是標準 `--field-px`(量的是沒有 Tag / 頭像 / 畫得出來的前置元素時,第一段畫得出來的字);每則 story 量到的欄位數不少於 `scripts/data/field-text-left-edge-inventory.json` | 四組,以閘檔頭 `@gate-contract` 與「對照組 `--selftest`」段為準:左內距推 6px 必紅;最前面塞畫得出來的方塊 → 覆蓋清單必點名;塞讀屏專用播報區(空的、帶字兩種裁法)→ 個數不少、零偏離,而且每趟至少要有一個欄位騙得過「有盒子就算畫得出來」的舊判準,否則判「對照組沒有作用」紅 |
| `scripts/gates/browser/searchable-field-keys-invariant.mjs` | 只選「不限」× 欄位內搜尋框:關著與不可搜尋的「不限」同位置同色(窄欄位長標籤截斷寬、依內容寬的欄寬也相同)、打開變灰色提示且讀屏略過、打字讓位、字刪光回來、換行模式欄高不變、依內容寬時打開與打字欄寬不變;Backspace 刪掉「不限」;一鍵清空後反白落在「不限」那一列(story `combobox.stories.tsx`「不限 × 欄位內搜尋」;依內容寬與窄欄位長標籤兩對在 `packages/design-system/src/components/Field/field.stories.tsx`「欄位內搜尋讓位 × 欄寬驗證」;都是 test-only) | 在頁面上讓「不限」打開後仍是黑字、打字時仍並排,或拿掉讓位後留下寬的量尺,K4 那幾列必須紅(對修前建置實跑同樣紅) |

前兩支在 CI 的 `verify-browser-select-all` job、第三支在 `verify-browser-field-edges` job、第四支在 `verify-browser-searchable-fields` job 裡跑(各自用該 job 的 storybook build)。
