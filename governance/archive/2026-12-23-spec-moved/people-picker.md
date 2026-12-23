# people-picker.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/PeoplePicker/people-picker.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 讀屏名稱的經過

規則留在 `people-picker.spec.md`「多選顯示樣式(multiDisplay)」。

Multi 模式搜尋文案公開 `searchPlaceholder` / `searchAriaLabel`，分別轉送 wrapped Combobox 的可見 placeholder 與搜尋 input accessible name；`emptyText` 只負責 filtered-menu 空態，三者不互相代用。Single mode 的 inline search accessible name 沿用 PeoplePicker `aria-label` / Field label，因底層 Select 不公開獨立 `searchAriaLabel`。**Multi `searchIn='trigger'`(欄位內搜尋框)與 Single 同一條**:有欄位名稱(`aria-label` / Field label)時用欄位名稱,`searchAriaLabel` 只在兩者都沒有時當退路(2026-10-21,r1b fields N2;規則住 `packages/design-system/src/components/Combobox/combobox.tsx` `searchAriaLabel` 與 `packages/design-system/src/components/Select/select.spec.md`「ARIA / Pattern」)—— 修前打字把焦點搬進欄位內搜尋框後,讀屏從「必要出席者」變成「搜尋人員」;浮層內搜尋框(`searchIn='menu'`,預設)仍用 `searchAriaLabel`。

## `clearable` 與兩個讀取參數補上的經過

規則留在 `people-picker.spec.md`「一鍵清空(clearable)」「Loading」。

`clearable`(2026-08-05 加)機械轉發 wrapped Select(single)/ Combobox(multi)——X 的渲染、位置與清空行為 SSOT 在基座與 family canonical,本元件不另定義:
- **何時出現、清完收不收、點欄位開關、打開時焦點與後綴圖示**:全欄位家族一條,住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」與「下拉箭頭」段(2026-12-09:單人 = 能打字的單選,× 只打了字也出現、清完收起、打開時箭頭換成搜尋圖示;多人欄位內搜尋 = 能打字的多選,清完不收)
| `optionsLoading?: boolean` | **人員名錄**在抓(2026-09-09 改名自 `loading`) | 只在選單內;觸發點不轉圈 | `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「Loading」 |
`filterOption?: boolean` / `onSearchChange?: (value: string) => void`:遠端搜尋名錄(人數多、只能問伺服器)時的開關與回呼,機械轉發 Select / Combobox。`suggestions?: PersonValue[]` / `suggestionsLabel?: string`(預設「建議」)/ `searchHintText?: string`(預設「輸入關鍵字搜尋」)(2026-09-09):建議人員 = 最近指派 / 同團隊;人員經 `personToSelectOption` 轉成選項後 forward,已選的人回查 `people` + `suggestions`(`directory`)。SSOT `select-menu.spec.md`「遠端搜尋」「Suggestions」。
**為什麼補 `optionsLoading`**:之前 PeoplePicker 沒有這個 prop,consumer 只能在 fetch 完成前傳 `people=[]`——開選單看到的是「沒有人員」,把「還在載入」講成「確定沒有」,語意錯(`packages/design-system/src/components/Empty/empty.spec.md`「何時不用」Loading 列)。

## 底層實作與搜尋型態表的沿革

規則留在 `people-picker.spec.md`「與 Select / Combobox 的分界」。

| 底層實作 | Popover + Command + SelectMenu | 自建 listbox（`role="combobox"` div + cmdk SelectMenu，`select.tsx`）,不分裝置同一條(`packages/design-system/src/components/Select/select.spec.md`「單一路徑（不分裝置）」) | 自建 listbox（`role="combobox"` div + cmdk SelectMenu + Tag overlay，`combobox.tsx` CustomCombobox）,不分裝置同一條(2026-09-18 移除原生分支,`packages/design-system/src/components/Combobox/combobox.spec.md`「單一路徑（不分裝置）」) |
**搜尋型態 SSOT canonical**（A1-A5 spec,2026-05-11;2026-05-12 補 PeoplePicker multi `searchIn` opt-in）：
| **inline-trigger**(= 觸發欄位內的搜尋框,`searchIn='trigger'`) | 單選 + 需快速 type-and-pick(選完收起);多選 opt-in 時每選一位清空關鍵字、接著打下一位 | `<Select searchable />` / `<Combobox searchable searchIn='trigger' />` / `<PeoplePicker value={person} />`(single = value 非陣列)/ `<PeoplePicker value={[...]} searchIn='trigger' />`(multi opt-in;無 `multi` prop — 單/多選由 value 是否為陣列決定,見「單選 vs 多選」)|
關鍵字去留與選完焦點的單一住所 = `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「搜尋關鍵字何時保留、何時清空」與「A11y 預設」Focus 段;本表只標型態。多選 × inline-trigger 的兩種顯示(頭像堆疊 / 每人一顆標籤)× 已有人 / 還沒選,範例 = `people-picker.stories.tsx`「多人 × 欄位內搜尋」(瀏覽器閘 `scripts/gates/browser/searchable-menu-focus-invariant.mjs` 從 index 讀到它,量焦點、關鍵字、Tag ×、一鍵清空與空值)。

## 觸發欄位各狀態的經過

規則留在 `people-picker.spec.md`「Trigger display SSOT canonical table」。

| open + inline-search、選 1 人 | input cursor + 該人名 overlay(本人名字當記憶提示,按空間 ellipsis;`select.tsx` `triggerEmptyPlaceholder = placeholder \|\| '搜尋…'` + `showSelectedOverlay` span 顯人名,2026-05-15 Bug 2 fix 改 span overlay 取代原 native placeholder)|
| closed | avatar + 人名 + ellipsis(= 單人 closed,共享 `PersonDisplay`)。搜尋框在欄位內(`searchIn='trigger'`)時,同一列還有恆在的搜尋框那一格(Combobox `flex-auto`):名字那一格**只拿自己要的寬**、放不下才省略,剩下的給搜尋框(`people-picker-helpers.ts` `getPeoplePickerTagWrapperClass` 第二個參數)。閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` K4-people-narrow,與同寬單人欄位比(2026-10-07 前兩格平分寬度的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|
| 互動(滑過 / 聚焦頭像,各 state 皆同) | **= 單人**:只出名片,**沒有移除 ×**(§E「互動」列)。降階的是整個單人樣子,不是只換外觀 —— 多人才有的頭像 ×(§D)不帶過來。移除這一位:選單裡取消勾選 / 關鍵字空白時按 Backspace(`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Keyboard Backspace 列)/ `clearable` 的一鍵清空。2026-08-02 至 2026-12-01 這裡有 ×(滑過頭像出現、單人欄位沒有,user 2026-11-30 截圖;BL-098),閘 `scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs` |
| open + inline-search | avatar + **input cursor**(原本人名位置被輸入區取代;**因 avatar 仍可見,placeholder 永遠空,只剩 cursor** — 對齊 §E 「avatar 存在 → placeholder 空」rule,避免視覺重複造成混亂)。實作:Combobox 以 `tagRenderer` 第三個參數 `ComboboxTagRenderState.searchActive`(欄位內搜尋框開著)告訴本元件,這時那一格只畫頭像、名字的位置空出來(`person-display.tsx` `PersonDisplay` 的 `nameYielded`:頭像到名字之間同一個 `gap-2` 留著,搜尋框剛好從原本名字那條線開始;外層不撐滿,`people-picker-helpers.ts` `getPeoplePickerTagWrapperClass` 第二個參數)。2026-10-07 前這一列有寫、程式沒做:打字時畫成「Alice Chen bo」(待辦總帳 K4,閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs`)。**讓位不改欄寬**:名字原本的寬(連同後面那個插入點)併進搜尋框那一格(Combobox `yieldedTagText`,看不見的量尺)—— 依內容寬(`width="hug"`)的欄位打開、打的字沒超過名字之前欄寬都不變(同日驗證回報:沒有這一格時打開就縮 69px、× 與箭頭往左跳;與「不限」同一條,`packages/design-system/src/components/SelectMenu/select-menu-unrestricted.spec.md`「欄位顯示」)|
| open + inline-search、**已選**(length≥2)| **avatar stack + 圓形 +N + input cursor 在 +N 的右側**(空的搜尋框只佔一個插入點寬,stack 跟 +N 不動;打的字放不下時頭像收進 +N 讓出打字的位置 —— 頭像數公式先扣搜尋框的量尺寬,`packages/design-system/src/components/Combobox/combobox.spec.md`「欄位內搜尋框的寬度」,2026-09-30;cursor 接在 +N 後;empty search 不顯 placeholder,純 cursor。Combobox 欄位內搜尋框恆為 Tag 區最後一格,見 `packages/design-system/src/components/Combobox/combobox.spec.md`「邊界案例」Empty)|
`MultiPersonDisplay`(頭像疊)放在 PeoplePicker 以外、直接放進一段文字的行框裡時(例:水平 DescriptionList 的值),整個頭像疊靠行頂、佔滿第一行、不撐高那一行(`person-display.tsx` 根元素 `align-top`;規則與修前實量見 `packages/design-system/src/components/DescriptionList/description-list.spec.md`「標籤與值的對齊」做法第 2 點)。
| Empty-state inline-search placeholder(未選時 → trigger empty placeholder) | `select.tsx` `triggerEmptyPlaceholder = placeholder \|\| '搜尋…'` / `combobox.tsx` CustomCombobox 欄位內搜尋框(空值也渲染,`placeholder` 屬性顯示 trigger empty placeholder;2026-09-30 修正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|
| 單人 inline-search、已選、open | ❌(input **取代** avatar/name,avatar 消失)| 該人名以 span overlay 顯示(memory aid)— `select.tsx` `triggerEmptyPlaceholder` / `showSelectedOverlay`(2026-05-15 Bug 2 fix 改 span overlay)|
| 多人 inline-search、length=0、open | ❌(empty)| placeholder = **trigger empty placeholder「請選擇人員」** — `combobox.tsx` CustomCombobox 欄位內搜尋框(2026-09-30 起真的渲染,見上表 Empty-state 列)|
**搜尋預設模式(2026-05-15 原記 user 拍板〔UD-J37〕,查無原話 —— 2026-12-22 改標 AI 推導,BL-269)**:多選系列 default `searchIn='menu'`(panel-top search)。`searchIn='trigger'` 為 opt-in。Single mode 永遠 inline-search(Select 慣例)。
**觸控也沒有例外(2026-12-20 起)**:觸控上兩個 surface 都跟桌機一樣照 §B/§C/§D(user 原話與經過見「觸控裝置」段)。cell 觸控編輯開的是與桌機同一套自訂浮層(Combobox 沒有觸控原生路徑,見 `combobox.spec.md`「單一路徑(不分裝置)」),已選成員在浮層裡打勾、可再點取消(2026-09-18 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
**Avatar 左 inset SSOT**:single trigger / multi stack 第一個 avatar 距 trigger.left = **12px 固定**(不隨 size / density 漂移)。實作:PeoplePicker form context + 有 tag → `cn(className, '!px-[var(--field-px)]')` inject 12px override 到 Combobox Field wrapper,**覆蓋** Combobox `tagPadding[size]` density-dependent calc 公式(該公式在 default lg + 全 comfortable 共 4/6 組合漂離 12px,故報廢改固定值;推導史詳 git log 2026-05-13);`tagAreaPaddingLeftPx={undefined}` 不再 +8 magic。Cell context 不 inject:無框款的左右內距 = `--table-cell-px` − `--field-border-width`,第一個頭像在格子左緣往內 `--table-cell-px`(= 表頭字;2026-11-25 前內距寫 `--table-cell-px`、頭像在 13,`packages/design-system/src/components/Field/field-controls.spec.md`「Field 框架地圖」的「軸一 `mode`(4)× 軸二 `variant`(2)」那句)。固定 inset 讓 avatar 與其他 Field control 的文字起點共享同一水平節奏，不被 density 改寫。
**常見誤解**:(1)「PeoplePicker 只是 Combobox + avatar 皮」— 它有自己一層 SSOT(avatar 12px 固定 inset / 圓形 +N chip / avatar-presence placeholder 規則),見上方 §A 繼承表;(2)「拿來展示 team 名單」— 它是選擇器,純展示用 `MultiPersonDisplay` / `ProfileCard`(見禁止事項)。

## 觸控多選 2026-08-05 改 pill、2026-12-20 改回的經過與原話

規則留在 `people-picker.spec.md`「觸控裝置」。

**單人**(wrapped Select)與**多人**(wrapped Combobox)都不分裝置,只有自建浮層一條路(`packages/design-system/src/components/Combobox/combobox.spec.md`「單一路徑（不分裝置）」)。**Display 層與桌機同 SSOT — 「Trigger display SSOT canonical table」§B-§D 對觸控同樣成立**(2026-08-05 user 回答 AI 選項題的原話「你能確保完全不動到桌機，然後手機上自動把多選 people picker 改成 combobox的型態？基本上所有樣式互動都是combobox 的SSOT,不要再另外造輪子」;單人分支照同一原則延伸 = AI 推導,2026-12-06 knowledge-prune 補原話;先前 native 分支硬編碼純文字/文字 Tag,手機 edit 單人無 avatar、多人掉回矩形 pill = canonical 違反,已修):
- **多人 edit → 跟桌機一樣(2026-12-20 改;取代 2026-08-05 的自動降階 pill)**:觸控多選不看裝置,照 consumer 給的 `multiDisplay` —— 預設頭像堆疊 + 圓形 +N,移除 × 照桌機是滑過才出現(觸控上點一下就是滑過,`packages/design-system/src/styles/base.css` 的 hover 變體,BL-006);明寫 `multiDisplay='pill'` 時手機與桌機都是 pill。form / table-cell / inline-edit / toolbar 都一樣,沒有觸控分支。**user 原話**(2026-12-20,逐字,協調者 session 9ad80e37;回答協調者的選項題「乙:改成跟桌機一樣，用頭像疊在一起顯示。缺點是在手機上比較容易誤刪。」):「改成跟桌機一樣」。這則**取代**前一個決定:2026-08-05 觸控多選在 form surface 自動降階為既有 `multiDisplay='pill'`、table-cell / inline-edit / toolbar 維持 stack(那次的原話見上段「你能確保完全不動到桌機，然後手機上自動把多選 people picker 改成 combobox的型態？基本上所有樣式互動都是combobox 的SSOT,不要再另外造輪子」;當時的理由是 stack 的移除鈕要滑過才出現、觸控沒有滑過,而讓每個 avatar 恆顯 X 視覺過載 —— 前半句在 2026-12-04 觸控也有滑過之後不成立)。**已知代價**(選項題裡寫明「缺點是在手機上比較容易誤刪」,user 照選):移除 × 平時透明,手指直接點到 × 的位置時 × 現身與移除同時發生,比 pill 容易誤刪。
- **移除與新增**:pill 上的 X 照常可點(移除成員);新增成員是點欄位開同一套自訂浮層(Combobox 沒有原生路徑,見 `combobox.spec.md`「單一路徑(不分裝置)」;2026-09-18 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- **選單**:單人與多人在觸控上開的都是與桌機同一套自建浮層,avatar + description 選項照常(本段 2026-10-21 更正的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

## 唯讀焦點與停用名片的修正

規則留在 `people-picker.spec.md`「readonly / disabled」。

- **readonly 的焦點**(2026-11-11):外框本身不是 tab stop,頭像才是(開名片卡)—— 鍵盤聚焦頭像 = 頭像自己的全域 2px 外描邊,**欄位邊框不亮**(一個 tab stop 一個指示器;修前 `focus-within` 讓頭像外描邊 + 欄位邊框兩個同時出現);滑鼠點頭像兩者都不畫(唯讀欄位滑鼠點不變,規則 `packages/design-system/src/components/Field/field-controls.spec.md`「Focus 行為」readonly 段)
- **disabled**：灰化整個 field，不可互動——含 avatar dim（host-controlled opacity）+ 抑制 avatar ProfileCard hoverCard（無 HoverCard wrapper / 無 tab stop；2026-07-14 修，原 hoverCard 未抑制 falsify「不可互動」）

## anatomy 與屬性轉發的出處

規則留在 `people-picker.spec.md`「ref / props 轉發例外說明」。

- `Inspector` —— 互動式 prop 試玩(`mode` × `size` × `disabled` 即時切換,搭 `SAMPLE_PEOPLE` fixture)。對齊全部同類 composite Field Control(Combobox / Select / SelectMenu / DatePicker / TimePicker / NumberInput / LinkInput 皆有 Inspector)的 DS 慣例,單組合即時試玩 prop。
PeoplePicker 是 **composite 元件**(內部 wrap `<Select>`(single)/ `<Combobox>`(multi)),其主 API 為 declarative(value / onChange / size / mode / people...)。**有套 `forwardRef` + HTML root props spread**(fix 2026-05-07 v15.10,`people-picker.tsx#PeoplePicker` 的 `forwardRef` 與 `...rest`):

## 各參數補上的日期與來源

規則留在 `people-picker.spec.md`「邊界案例」。

- **清單的高度上限(`maxHeight`,2026-11-24)**:人員帶 `description`(例:職稱、信箱)時是兩行列,預設上限用兩行列的半列原則(標準密度 5.5 列,最後一個人切在半列);沒有說明時照單行列;傳 `maxHeight`(數字 px 或字串)取代預設、不超出可用高。單選轉給 Select、多選轉給 Combobox,最後到 SelectMenu(`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「清單的高度上限」);理由與公式住 `packages/design-system/src/components/Command/command.spec.md`「清單捲動上限(半列原則)」。
- **選單浮層的最小寬度(`minWidth`,2026-11-26,產品 canary 回報 C1)**:單選轉給 Select、多選轉給 Combobox,最後到 SelectMenu;只能把下限往上拉(有效下限 = max(觸發欄位寬, 15rem, minWidth)),規則住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「視覺 vs 語意」。分組(`groups`)本元件不收:人員資料(`PersonData`)沒有 `group` 欄位,要分組得先定人員資料的分組欄位,不在本次範圍。
- **放入表單(`useFormValidation`,2026-11-26,產品 canary 回報 C25)**:`<PeoplePicker {...form.getInputProps('reviewers')} />` 單選與多選都支援(`packages/design-system/src/components/Field/form-validation.spec.md`「v1 邊界」(a))。`name` 是明列的參數,只轉給編輯中的 Select / Combobox(掛在可聚焦的觸發欄位,規則 8 靠它定位);value / onChange / onBlur / onKeyDown / data-* 經其餘屬性轉下去,所以規則 2 / 4 / 8 走的是 Select / Combobox 那一條。檢視 / 唯讀 / 停用不掛 `name`(沒有可聚焦的欄位)。單選 / 多選由 `value` 的形狀決定(陣列 = 多選),而表單裡的值與 onChange 一律是陣列:單選要在展開之後蓋上 value:`<PeoplePicker {...form.getInputProps('owner')} value={form.values.owner[0] ?? null} />`(`people-picker.tsx` 的 `isMulti` 與 `handleSingleChange`)。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 B-popup(單選、多選打開彈出層不提早報錯)與 C-people-focus(送出失敗焦點落在第一個錯誤欄位),對照組 `people-picker-drops-name`。
- **Disabled**:`disabled` → `resolvedMode='disabled'`(`useResolvedFieldMode`),走獨立 static-display 分支(`people-picker.tsx`「readonly / disabled」段)——渲染靜態 `<div>` 包 `MultiPersonDisplay` / `PersonDisplay` + `ItemSuffix` ChevronDown 類型身份 indicator(2026-06-26:disabled 保留 chevron、readonly 不顯示;naked variant 依 `showDisplayEndIcon`),**不** wrap Select / Combobox、無 dismiss X、無 inline-search input。token 走 M24 state precedence(`text-fg-disabled`,含 chevron)。
- **停用某一位(`PersonData.disabled` + `disabledReason`,2026-12-03,BL-059)**:user 2026-11-29「人員要可以停用吧？記得這個要做不要漏掉，但不一定要這版上」。例:休假中不可指派。人員資料帶 `disabled`(與原因)→ 轉成選項的 `disabled` / `disabledReason`(`people-picker-helpers.ts` `personToSelectOption`;單選 Select、多選 Combobox 同一支),行為與長相照選單停用項同一套:帶原因的方向鍵停得到、不能選,停到或滑過時原因出在選項右側(Tooltip),讀屏固定念;沒原因的照舊跳過;原因不寫進 `description`(`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「邊界案例」Disabled option,行為 owner `packages/design-system/src/components/Command/command.spec.md`「邊界案例」Disabled item)。只影響選單裡那一列:已選值的顯示不變。頭像照既有規則:不變暗(`packages/design-system/src/components/Menu/menu-item.spec.md` `startContent` 段「與 `avatar` 不變暗的分界」)、滑過照出名片(`packages/design-system/src/components/Avatar/avatar.spec.md`「Avatar HoverCard 原則」人員頭像一律觸發;頭像是名片的觸發點,不是選項本身)【AI 推導:兩條既有規則套到停用列】。範例 `people-picker.stories.tsx`「停用某位成員」。
- **Loading(async people fetch)**:`optionsLoading`(2026-09-08 補轉發、09-09 改名,見「Loading」段):選單內僅空清單時載入列、觸發點不轉圈。**禁**再用 `people=[]` 假裝 loading(會顯示「沒有人員」,語意錯);`loading` 是值處理中(觸發點轉圈),不是名錄載入。
- **Empty(no search results)**:`emptyText` 預設「沒有人員」(見「搜尋」段;渲成一列 `MenuItem message`,不用 `Empty`);只在真的沒有任何可選時 —— 遠端搜尋還沒打字是建議群組或「輸入關鍵字搜尋」;無 creatable mode(人員不可建立)。
- **Empty(no value selected)**:single mode → trigger 顯 placeholder「請選擇人員」;multi mode `value=[]` → trigger 同 placeholder(無 avatar stack 渲);詳「Trigger display SSOT canonical table」B-D 段。

## 鍵盤與焦點的經過

規則留在 `people-picker.spec.md`「A11y 預設」。

- Tab / Shift+Tab(picker 開著)— **single**(包 `<Select searchable>`):選定反白那一位 → 收起 → 焦點走到觸發欄位的下一個 / 上一個可 Tab 元素;**multi**(包 `<Combobox>`):行為不變,預設 panel-top 搜尋時 Tab 在面板裡繞圈(搜尋框 → 清單 → 全選),`searchIn='trigger'` 時焦點在欄位內、Tab 照 DOM 順序走(觸發欄位已是頁面最後一格時會走進浮層,2026-09-30 實測)。規則住 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」;單選的細節與 W3C 出處見 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」(來源 = 待辦總帳 B11)
- →(選單清單裡的頭像名片)— 每一位的頭像(名片觸發點)**不在 Tab 路上**(09-25 前多選浮層 4 人 = 4 站);多選浮層內搜尋時,插入點在字尾按 `→` 進反白那一位的頭像(名片浮出),`←` 回搜尋框;頭像上 ↑↓ / Home / End 回搜尋框並移反白、Tab / Shift+Tab 一下離開清單、Enter / Space **不**選這一位。2026-09-25 待辦總帳 B9 路線乙,user 逐字「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」;按鍵表住 `packages/design-system/src/components/Command/command.spec.md`「A11y 預設」(鍵盤路由 Command 提供,本元件不另寫)。欄位裡已選人員的頭像 / 移除 ×(stack)照 Combobox Tag 移除契約(`packages/design-system/src/components/Combobox/combobox.spec.md`「Tag 操作」),不在此列;「+N」浮出清單裡的人員 Tag × 也是同一條:本元件的 `renderHiddenTag` 用 Combobox 給的第二個參數 `onRemove` 移除(2026-09-30 前自己呼叫 `onChange`,跳過焦點接力 → 焦點掉到 body;搜尋框握著焦點時按它,焦點也被搬走,實測)
**Focus**:single mode 包 `<Select searchable>`,規則同 Select spec「Focus」段(2026-09-10 更正兩次;user 問「people picker 明明是可以打字的輸入框，按照畫框原則在此情境是要畫成外框的嗎？」與「Combobox 和 select 這兩大類的鍵盤焦點是否設計不一致？」):**開啟時**是可打字的插入點控件 → 不畫外框、Field wrapper 邊框轉色;**選完(Enter / 點選)浮層關閉後**輸入框卸載、觸發器顯示已選人員並拿回焦點 —— 此時同樣只有邊框轉色、**不畫外框**(Field 家族一致;multi mode 開著時焦點留在搜尋框(浮層內或欄位內),滑鼠點選與 `Enter` 相同,規則 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段;插入點控件本來就沒有外框)。浮層開著時欄位外框一律維持聚焦的框,不看焦點在欄位內還是浮層內(single / multi 都是;唯一出處 `packages/design-system/src/components/Field/field.spec.md`「Field state machine SSOT」的「欄位自己的浮層開著」)。focus management 由元件 own。閘:`virtual-cursor-modality-invariant.mjs` G 段。
移除已選人員後的 focus order 消費 Combobox collection contract：下一個 remove control → 前一個 → owner combobox trigger，禁止 focus 掉到 `body`(實作全 DS 一支 `packages/design-system/src/lib/collection-removal-focus.ts`,2026-10-01)。Stack avatar remove button 必保留 `data-collection-remove` marker 供 owner 統一接管。移到只剩 1 位時那一位降階成單人樣子、沒有 ×(§C「互動」列),下一個 / 前一個都沒有 → 焦點回欄位(範例 `people-picker.stories.tsx`「移除焦點接力驗證」)。
