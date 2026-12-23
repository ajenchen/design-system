# date-picker.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/DatePicker/date-picker.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## `DatePicker.Range` 的 `defaultOpen` 是怎麼來的(2026-11-27)

規則留在 `date-picker.spec.md`「Open-pair rationale:defaultOpen + onOpenChange,無 controlled open」。

【AI 推導:做法與「開啟時作用端從開始端起」】2026-11-27:放在 `InlineEdit` 裡時點一下進編輯就開好日曆、焦點在日曆裡,同表格編輯器的一步展開;修前沒有這個參數,Calendar 詳情的時間欄點一下只把焦點交給開始端、要再點一次,user 2026-11-27 原話「為何日期就地編輯點了第一下不會自動 focus?」

## 為什麼從原生日期輸入改成自建 DateGrid、`Calendar` 為什麼改名(2026-04-19 / 04-21)

規則留在 `date-picker.spec.md`「DateGrid popup(本 DS 自建)」。

DatePicker 使用**本 DS 自建 DateGrid** + Popover 而非瀏覽器原生 `<input type="date">`。歷史變更(2026-04-19):原本遵守「不自建 calendar」禁令以保留 mobile 原生 wheel UX,但 `AGENTS.md`「每次任務前的 6 條 mindset」#1 擴充後明確要求「視覺上也必須跟世界級一樣整齊」——原生 picker 視覺不受控、跨瀏覽器不一致,無法達成與 Dialog / SelectMenu / Combobox 等浮層的視覺連續性。遂改為自建 DateGrid。

**命名變更(2026-04-21)**:原 `<Calendar>` 元件改名為 `<DateGrid>`(DatePicker 內部 primitive),讓 `Calendar` 這個命名留給真正的事件檢視 canvas(「Calendar」讓人想到看行程的整頁畫布;挑日期的格子用功能命名,兩個東西不共用一個名字)。DatePicker 內部 primitive 以功能命名為 `DateGrid`。

## 面板內距的舊寫法 `p-3`(2026-12-11 訂正)

規則留在 `date-picker.spec.md`「Spacing canonical」。

- 面板內距、chevron 與日期格的對稱、day cell 與 week header 尺寸的正本都是 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「Spacing canonical」,本處不重述數值:
  內距住在每一張月曆身上(左右讀 `--item-px`、上下讀 `--field-px`,沒有容器換它時 md 四邊都 12),chevron 到面板邊距 = 最邊欄日期格到面板邊距、
  年月列到面板頂 = 最後一排日期到面板底。2026-12-11 前這裡寫「實作走 `p-3`」—— 實作 2026-09-18 起就不是 `p-3`,只是 md 時剛好都是 12

## Typed input 的 v1 限制舊寫法、預設 `false` 的決定經過(2026-11-15 / 11-17)

規則留在 `date-picker.spec.md`「Typed input」。

**v1 limits**:US `MM/DD/YYYY` vs EU `DD/MM/YYYY` ambiguous → Date.parse fallback;locale-aware format prop deferred v2;TimePicker typed input deferred(column picker UX 不同)。

**預設 false 的理由**(user 2026-11-17 決定):user 對決策頁 r10 第 6 題④的留言(逐字,貼在「我的建議：乙」那一段):「我要選甲，維持，這開關本來就是由消費者自行評斷情境決定開與否，改成乙並不是在所有情境都比較方便」—— 要不要能直接打字由消費者依情境開 `typeable`;預設維持只能點開日曆選,行為不變。AI 當時建議乙(預設可打字),user 未採。2026-11-15 前這裡的理由只寫了相容,已撤。

## 可輸入模式的開啟行為,2026-12-09 前的做法與更早的舊宣稱

規則留在 `date-picker.spec.md`「可輸入模式的開啟行為(2026-09-07 訂;2026-12-09 收進全家族一處)」。

規則住 `packages/design-system/src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」:點欄位任何地方(文字、空白、圖示)→ 開、開著再點不關、焦點全程留在輸入框可繼續打字(按下不失焦、打到一半不被驗證);鍵盤 `↓` / `Alt+↓` → 開且進日期格(該處三的例外)。本元件落地:指標打開時日期格不 `autoFocus`、`PopoverContent` `onOpenAutoFocus` 擋預設落點、外框 `onMouseDown` 把焦點留在 / 放進輸入框(`date-picker.tsx` `handleFieldClick` / `handleFieldMouseDown` / `openFocusInGrid`)。2026-12-09 前是「日期格先拿走、下一幀搶回輸入框」:按下就失焦(打一半「2026/0」點一下框就被標成格式錯誤)、第一次就點圖示時焦點留在日期格、開著點框會關(user 2026-12-09 回報,協調者在 PR #190 預覽重現)。

**訂正一則舊宣稱**:經過(先前程式碼註解把「點圖示才開日曆」當成世界級的可打字日期做法,一手文件相反;當時實測日曆一開焦點就被搬走、打不了字)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 外框改成點擊目標的經過(2026-09-27)

規則留在 `date-picker.spec.md`「結構」。

**外框本身就是點擊目標(2026-09-27)**:外框的內距與 1px 邊框底下沒有按鈕,指到那裡外框會亮(`hover:border-border-hover`),此前點下去什麼都不發生 =「亮著卻點不到」(`ds-canonical/references/hit-area-canonical.md` 一-1;09-27 全面稽核實測抓到,是 N53 那一族漏掉的第 7 處)。規則:點在外框裡、不是任何控件上 → **開離指標最近的那一段**(以起訖兩顆鈕的中線為界:左半開起始日、右半開結束日),焦點落在該鈕 —— 這是滑鼠點,該鈕不畫鍵盤焦點框(先用過鍵盤時 Chromium 會把這次程式聚焦判成 `:focus-visible`;起訖兩顆鈕掛 `lib/pointer-focus-guard.ts`,依 `ds-canonical/references/focus-canonical.md`「什麼時候畫」第三個差異;2026-12-12 BL-301,閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs` FRAME_PROBES);外框游標一般手形(它會開面板,不能打字 —— 此前的 `cursor-text` 是錯的)。同家族 Select / Combobox / TimePicker / PeoplePicker 的外框本身就是點擊目標(`field-wrapper.tsx`「點外框 = 點輸入處」註解),本條只是補齊漏網。世界級同向:Ant RangePicker 整個外框掛 `onClick`(rc-picker https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/Selector/RangeSelector.tsx#L238-L249 根節點 `onClick={onClick}` → https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L471-L487 `onSelectorClick` → `triggerOpen(true)`;mousedown 時 `preventDefault` 讓焦點留在輸入處)、Carbon DatePicker 走 flatpickr `clickOpens: !readOnly`(https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/DatePicker/DatePicker.tsx#L677)。〔做法由 AI 提出;user 09-27 對甲案(點外框 = 開那一段)答「確保符合我們一致的設計語言且不違背世界級的設計就照你建議」,條件式同意,條件核對如上〕

## 作用端指示的原始碼出處、底線改盒子的決定經過、外框要不要一起亮的查證全文(2026-05-02 → 11-27)

規則留在 `date-picker.spec.md`「Active-end 機制」。

對齊 Ant Design 實證(react-component/picker 原始碼,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/RangePicker.tsx#L690-L698):**input-click 切換 activeEnd**,而**非** footer toggle / radio 按鈕。

**Source citations**:
- Ant `activeIndex` tracking + `getActiveRange`:`https://github.com/react-component/picker/blob/master/src/PickerInput/RangePicker.tsx`(`function getActiveRange(activeIndex) { return activeIndex === 1 ? 'end' : 'start' }`)
- Ant `useRangeDisabledDate`:`https://github.com/react-component/picker/blob/master/src/PickerInput/hooks/useRangeDisabledDate.ts`(activeIndex=1 + start 已選 → date < start disabled)
- Material X DateRangePicker docs:`https://mui.com/x/react-date-pickers/date-range-picker/`(同 input-driven activeEnd 派)
- Atlassian DateRangePicker:`https://atlassian.design/components/datetime-picker/`

- 視覺指示:作用端**盒子**(RANGE-END(定)2026-11-27)。user 原話(逐字;前兩句是問句,⏎ = 原文換行):決策頁 q6 備註「不要有底線，然後整段寬上淺藍色底，但會有相等的邊距不會貼在邊上？邊距看要怎麼訂比較符合我們ds一致的設計語言」;對第 1 輪建議(關著時保留線)的回應「那為何不能直接以原本焦點框的視覺定義原則去決定到底焦點框⏎要怎麼長？為何要執著在那一條線？⏎那一條線不就是因為不清楚才被淘汰掉的嗎？？？？？」;對外框取捨(當時 AI 建議 (ii) 外框不亮)的回應「確認的話就照你建議」。2026-11-26 的 RANGE-FOCUS-BAR(定)(壓在欄位框下邊上的線;user 第四輪留言「應該是甲，但是你的圖片的底線長度應該要等同於上方的時間吧？」)**由上述原話取代**。

  - 外框取捨的確認結果(「確認的話」的那個確認):選項 (ii)「外框不亮、只剩那一顆的框」要成立,須有 ≥ 3 家世界級編輯態一手先例 —— 只有 Carbon ComboBox / MultiSelect 支持(外框外描邊只在輸入框聚焦時畫,https://github.com/carbon-design-system/carbon/blob/ee5f318855db9a30f7cc2e3d72b8da5c8fdab915/packages/styles/scss/components/list-box/_list-box.scss#L371-L385);Fluent 2 TagPicker(`:focus-within::after` 亮底線,https://github.com/microsoft/fluentui/blob/b9b6302a1b00e739e18c799cd1e74a62cd2a7ea7/packages/react-components/react-tag-picker/library/src/components/TagPickerControl/useTagPickerControlStyles.styles.ts#L67-L68)、Primer TextInputWithTokens(`:focus-within` 換強調色邊框,https://github.com/primer/react/blob/7cf064cd860065c0614d575d78fe1632a0634e5d/packages/react/src/internal/components/TextInputWrapper.module.css#L35-L40)、React Spectrum DatePicker(`useFocusRing({ within: true })`,https://unpkg.com/@react-spectrum/datepicker@3.14.1/src/Input.tsx L81-94)都是外框照亮。DS 裡「框內自己畫框、可 Tab 到」的同族有 8 類 —— Range 起訖、Combobox / PeoplePicker 的 Tag ×、PeoplePicker 頭像 ×、欄位清除 ×(Select / Combobox / DatePicker / Range / TimePicker / LinkInput)、Input / NumberInput 的 endAction、LinkInput 的連結與鉛筆、AgentPanel 輸入盒的附件 ×,以及唯讀控件(focus-canonical.md 規則二「唯讀的 Field 控件」列,已是 (ii));編輯態的 7 類現在都是兩個一起亮。確認不成立 → (ii) 的條件核准不生效,改採 AI 建議甲 (i)(既有規則機械落地,不新增 `packages/design-system/src/components/Field/field.spec.md` 例外),已告知 user【協調者依原話條件判定,user 沒有另外選 (i)】。

## 區間預覽的修正經過、各家對照與完整來源總帳(2026-09-23 → 09-26)

規則留在 `date-picker.spec.md`「區間預覽」。

- **滑鼠與鍵盤,最後一個輸入贏**:滑鼠移進某格 → 框到那格;鍵盤把看得見的焦點移到某格 → 框到那格,即使滑鼠還停在別格;滑鼠離開**日期格區**(格與格間的縫、可點日子圓外的四個角都算在內;移到月份標題、星期列或 footer 就算離開)時,框退回仍帶著鍵盤焦點的那一天(不是消失);「離開日期格區」不是「離開單格」—— 格與格之間 4px 的縫隙、日期圓外的四個角都**不屬於任何一天**,但 `DateGrid` 在指標停在縫或(可點日子的)角裡時**不把 leave 轉發**出來(見 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「日期格的命中區 = 可視形狀」的「現行機制」第 2 條),所以指標跨格時不論走不走中線,框都不會先消失再出現。**離開不論快慢都算**:格陣本身在指標離開時補送那一次在縫或角裡被吞掉的 leave(畫法與機制 owner `packages/design-system/src/components/DateGrid/date-grid.spec.md`「現行機制」第 4 條),框照本句退回鍵盤焦點日或消失。兩張月曆之間的空白也算離開日期格區。清除只由同一種來源做(滑鼠離開只清滑鼠設的、失焦只清鍵盤設的),點日期時前一格的 blur 不會把滑鼠剛設的停留日清掉。經過(縫 09-24 撤掉命中區外擴、角 09-26 補上、慢慢移出卡框 09-26 修 D1 / 待辦總帳 N54)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- **縫與角裡點下去 = 點停留日**(2026-09-26):框亮著時,指標停在縫或角裡(框仍停在上一天)點下去,結果與直接點框停著的那一天相同 —— 正在選結束日時,結束日變成那一天、浮層關;游標與日期同為手形。沒有框時(兩端都空、對面那端還空)縫與角點了沒反應、不是手形;鍵盤把框移到別天之後,滑鼠所在的縫與角也不接點擊。只算滑鼠(觸控維持原樣);鍵盤操作不變。規則、理由、世界級對照與實測的 owner → `packages/design-system/src/components/DateGrid/date-grid.spec.md`「縫與角裡的點擊」;閘 `scripts/gates/browser/datepicker-range-preview.mjs` `corner` / `gapclick` 兩家族。
- **框不是游標,鍵盤焦點框留在原地**:預覽框只回答「現在點下去會變成什麼」;鍵盤焦點框照 `ds-canonical/references/focus-canonical.md` 規則一留在焦點日,滑鼠 hover 不搬、不抹它(日期格是「不搶反白的常駐清單」:真 DOM 焦點 + roving tabindex,hover 只有 CSS)。所以焦點在 5/5、滑鼠停在 5/20 時,5/5 的往內 2px 藍線與 5/4→5/20 的預覽框同時存在、可以分離 —— 這是預期,不是不一致(user 2026-09-24 問,逐字節錄「為何出現鍵盤焦點之後，再用滑鼠hover在日期上，按照我們其他元件搶焦點的邏輯的話，鍵盤焦點不是應該要消失嗎？」,全句見 `ds-canonical/references/focus-canonical.md` 來源總帳;舊句漏了「的話」等字,2026-09-27 依 M36(a) 換回逐字;搶焦點只屬於 cmdk / Radix Menu 那類「反白 = 唯一游標」的浮層選單;日曆格 hover 與焦點各走獨立通道是五家一手來源一致的做法:[MUI X `DayCalendar.tsx`](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/DateCalendar/DayCalendar.tsx)(`focusedDay` 只由 keydown / focus 改)、[react-day-picker `DayPicker.tsx`](https://github.com/gpbl/react-day-picker/blob/main/packages/react-day-picker/src/DayPicker.tsx)(mouseenter 只轉呼叫 callback)、[flatpickr `index.ts`](https://github.com/flatpickr/flatpickr/blob/master/src/index.ts)(`onMouseOver` 只增刪 class)、[Polaris `DatePicker.tsx`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)(`hoverDate` 與 `focusDate` 兩個 state)、[W3C APG datepicker-dialog.js](https://www.w3.org/WAI/content-assets/wai-aria-practices/patterns/dialog-modal/examples/js/datepicker-dialog.js)(cell 只綁 click / keydown / focus)、[React Aria `useCalendarCell.ts`](https://cdn.jsdelivr.net/npm/@react-aria/calendar/src/useCalendarCell.ts)(hover 只 `highlightDate`))。閘:`scripts/gates/browser/datepicker-range-preview.mjs` 互搶段。

- **鍵盤焦點框往內畫**:日期格的焦點框一律往內 2px(格與格只隔 4px,track 與預覽框就在縫裡);藍底格(選中日 / 端點)1px 白線退 3px。幾何 owner `ds-canonical/references/focus-canonical.md`「填色元素上的內描邊」,畫法 owner `packages/design-system/src/components/DateGrid/date-grid.spec.md` cell state 表「focus-visible」列。

**來源總帳**(user 2026-09-23 原話,逐字):「我反而認為這種日期區間選擇器hover 到日期應該要讓使用者可以看出到底選下去之後實際的區間會變成怎樣，所以我反而認為是可以用現在藍色邊框的視覺語言去預框出選中後的區間」;Q1–Q4、Q6、Q7 「照你建議」(做 / 實線藍框 / 兩端都預覽 / track 留著 / 鍵盤同權 / showTime 同一套);Q5:「若有藍框區間的話,所 hover 到的日期不會是完整的一個圓圈,應該要與藍框區間在視覺上一氣呵成,所以所hover的日期的藍框不會是完整的圓形,而會是一個半圓,至於這個半圓的缺口朝向哪一邊則取決於正在選的是起始日還是結束日」。**先前三句被當成「規則」的文字**(date-picker.spec.md舊句「無 hover 預覽」、`date-grid.spec.md` 舊句「中段 hover ring 一併壓制」、story 舊說明「不出現第二層 hover ring」)都是 AI 在 2026-06-05 / 07-05 / 08-02 稽核時把程式行為抄成文件,沒有任何 user 原話;2026-09-23 差點據此反著修,user 提問後撤回。
同日看過預覽站後(逐字):「為何往前縮短和往後延長的範例看起來是一樣的? 以及為何範例要直接呈現鍵盤焦點?」(示範層兩題,修在 story 的 play:hover 由示範自己建立、開好浮層後放掉程式搬的焦點);「為何我 hover 到日期都會先看到一圈圓形藍色外框,閃了一下,才會變成半圓? 此外,鍵盤操作和滑鼠會hover在日期會造成畫面上的預期區間變得不精確,因為滑鼠和鍵盤沒有搶走彼此的焦點?」(兩題是 bug 回報,解法由 AI 定:靜態壓制 / 最後一個輸入贏);「然後我覺得date 的鍵盤焦點感覺要改成往內畫的那種,否則會跟區間藍框有視覺衝突,你仔細研究看要怎樣」「第五點,應該不只往內畫吧?否則整個選中狀態只會看起來是比較小的藍底?」「我會想要選D,因為 c的白線幾乎要切到文字了,你覺得呢?」+ 結構化選擇「D:1px 白線,退 3px」(焦點線是 user 拍板,兩個候選與數值由 AI 依 [Carbon `_flatpickr.scss#L561-L571`](https://github.com/carbon-design-system/carbon/blob/f577d3573ab87b97fb774a3482402ffed375aa1b/packages/styles/scss/components/date-picker/_flatpickr.scss#L561-L571) 的選中日 `.flatpickr-day.selected:focus { outline: 1px solid $layer-02; outline-offset: -3px }` 提出)。
同日晚間看預覽站(逐字):「圖一為何五月的區塊非五月沒有變成該有非當月的樣式?以前是這樣?我怎麼印象中我們有討論甚至修正過類似的東西?」(查證:從未定義過 outside × range,2026-09-07 只修 outside × disabled)+ 結構化選擇「兩月時不顯示鄰月日子」(user 拍板;兩個候選與各家原始碼出處見 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「outside」列)。2026-09-24 user 追問(逐字):「我的意思是兩月不渲染的世界級設計，其一個月預設會怎樣？到底要渲染還是不渲染？是否要一致？世界級的設計是怎樣？」→ 逐家讀原始碼列八家對照後,結構化選擇「維持現況,改寫成一條原則」(user 拍板;原則與對照表見 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「鄰月日子:一條原則」);「為何選區間,從某日「水平」移動到其隔日,藍色的區間框線都會閃動一下?」(bug 回報,根因 4px 縫隙,解法由 AI 定);「我不要用滑鼠看範例結果直接就看到鍵盤焦點,我當下明明就沒有用鍵盤操作」(示範層規則,owner `ds-canonical/rules/story-rules.md`「示範時的焦點」)。
2026-09-26(日期縫與角):R21 研究實測本 DS 在日期圓外的角會閃(偏離中線橫越時整條框消失 6–14 步;世界級對照與一手出處見 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「縫與角裡的點擊」),以及待辦總帳 N54 建議 ①「預覽亮著的任何位置、包括縫,點下去就得到正在預覽的值」(`governance/planning/2026-09-25-interaction-and-hover-remediation.md` N54 列,AI 措辭)後,同意批次 `:105` 記:「日期縫與角」屬 user 沒點名、依「其餘都照建議做嗎」的問法理解為照建議做的四項(總帳原文標為 AI 判讀、回報時明講);2026-09-26 的實作指示記為 user 決定:「日期圓圈外的角滑過去不再閃」「在縫或角裡點下去 = 確認正在預覽的那一天」「離開整張格陣時預覽照樣收掉(D1 保留)」。依據的原則是 user 同日原話(`:225`,逐字):「我滑到某個區塊但不是滑到文字上但文字卻變色了，此時表示產生了樣式變化，儘管沒滑到文字上，此時點擊也應該要有反應，我的意思是這樣」。「只算滑鼠、觸控維持原樣」與「鍵盤把框移走後縫與角不接點擊」是 AI 依此原則推導的邊界,user 未另外表示。

## `formatRange` 的舊理由、對照組、各家做法全文與命名三題(2026-11-25 / 11-26)

規則留在 `date-picker.spec.md`「區間檢視合併(formatRange)」。

- `formatRange`(預設 `false`)只管 `mode="view"`:兩端都有值時輸出**一段文字**,用標準 `Intl.DateTimeFormat.prototype.formatRange` —— 同一天自動合併、跨日寫兩端、起訖完全相同只寫一個值。合併規則全交給 Intl(ECMA-402 §11.5.8 [PartitionDateTimeRangePattern](https://tc39.es/ecma402/#sec-partitiondatetimerangepattern);MDN:「If the start and end dates are equivalent at the precision of the output, the output will only contain a single date.」[formatRange](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatRange)),元件不自己判斷「同一天」。

- **退回兩段的長相**【AI 推導 2026-11-25】:版面與 `formatRange={false}` 相同(起 → 終兩段、中間箭頭、各自截斷、空的那端照 `packages/design-system/src/components/Field/field-controls.spec.md`「null / undefined 值」),**每一端的日期與時間用合併顯示的同一套寫法**(下方「日期寫法」:兩位數月日、時間 12 / 24 跟語系;傳了 `formatOptions` 也是同一套補法)—— 開了 `formatRange` 的一頁上,合併的列與退回的列並排出現,不會一列 `07`、一列 `7`。2026-11-26 起這套寫法與兩段顯示的預設相同(都是兩位數月日)。時間照每一端自己:只有一端帶時間時,另一端只寫日期(與兩段顯示相同)。只有解析不了的那一端照原樣(與不開相同)。實作 `range-format.ts` `formatDateRangeEndpoint`;判定表 F 列與「同一頁日期樣式一致」性質把退回的列算進去(對照組:退回的列換成 2026-11-25 版的不補零寫法,同一支檢查必紅)。

- **取代的舊理由**:2026-11-25 版這裡寫「數字年月日、不補零 + 2 位數 24 小時」,理由是 ICU 在只有日期的跨日區間會丟掉補零、不補零才能整頁一致 —— 那是 AI 推導(commit cb4353d7),推不出「只能不補零」;已由上面的 user 決定取代。現在的做法是把 ICU 丟掉的零補回:合併時拿 `formatRangeToParts` 的每一段,選項要求兩位數的月 / 日若被寫成一位數就前面補 0 再接起來(`range-format.ts` `padRangeDateParts`;只補請求了兩位數的欄位,consumer 傳 `month: 'numeric'` 照它)。
- **補零不給開關**:日期一律補零是 DS 預設,沒有另一個參數管它;要別的日期寫法照舊傳整份 `formatOptions`(既有參數)。
- **12 / 24 的覆寫**:傳寫了時間欄位的 `formatOptions`(例 `{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }`)就照它、不補(判定表 X18)。世界級同一種做法:React Aria `hourCycle`「By default, this is determined by the user's locale.」(<https://react-aria.adobe.com/DateField>)、MUI X `ampm` 預設 `adapter.is12HourCycleInCurrentLocale()`(<https://mui.com/x/api/date-pickers/date-time-picker/>);Ant 是預設 24 小時、不看語系(反例,<https://raw.githubusercontent.com/ant-design/ant-design/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/time-picker/index.en-US.md>)。

對照組(換成它們,同一支「同一頁日期樣式一致」檢查必紅):
- **區間不補零(ICU 原樣)**:只有日期的跨日區間與帶秒的區間,ICU 會丟掉補零 → `2026/7/15至2026/7/17`,同一頁同時出現 `07` 與 `7` —— 補回那一步拿掉就紅。
- **文字月份 / `dateStyle`**(例 `dateStyle: 'full'` 同一天有時段是 `2026年7月15日 星期三 上午10:00–11:00`):zh-TW 只有日期的跨日區間一律換成數字月日 → `2026/7/15星期三至2026/7/17星期五`;同一頁會同時出現「年月日」與斜線兩種。
- **退回兩段不補零(2026-11-25 版)**:合併的列補零、退回的列不補,同一頁一列 `07`、一列 `7`。

**為什麼是選填、預設關**:設計系統的日期區間元件不在檢視時自動合併,出口是自訂格式函式,或在欄位外的文字用 Intl formatRange ——
- Mantine:預設兩端各自格式化再用 `labelSeparator` 接起來([get-formatted-date.ts L31-L33](https://github.com/mantinedev/mantine/blob/8f2ae606f8a37d5971f8315685e7daab44d9fbe2/packages/@mantine/dates/src/utils/get-formatted-date/get-formatted-date.ts#L31-L33));要別的寫法用 `valueFormatter`:「`valueFormatter` is a more powerful alternative to the `valueFormat` prop. It allows formatting the value label with a custom function.」([date-picker-input.mdx L59-L60](https://github.com/mantinedev/mantine/blob/8f2ae606f8a37d5971f8315685e7daab44d9fbe2/apps/mantine.dev/src/pages/dates/date-picker-input.mdx#L59-L60))。
- MUI X:每一端的寫法用欄位的 `format`、中間的分隔號用 `dateSeparator`,沒有把兩端合併的選項 —— 「You can use the `dateSeparator` prop to change the separator rendered between the start and end dates」([custom-field.md L27](https://github.com/mui/mui-x/blob/30c4193c80aaaa0362aad752ae92fbfeb61b4461/docs/data/date-pickers/custom-field/custom-field.md#L27));官方 Button 欄位範例也是兩端各自 `date.format(pickerContext.fieldFormat)` 再用 ` – ` 接起來([MaterialDateRangePicker.tsx L38-L42](https://github.com/mui/mui-x/blob/30c4193c80aaaa0362aad752ae92fbfeb61b4461/docs/data/date-pickers/custom-field/behavior-button/MaterialDateRangePicker.tsx#L38-L42));要別的長相就整個換掉 field(custom-field.md「Using a Button」,[L125](https://github.com/mui/mui-x/blob/30c4193c80aaaa0362aad752ae92fbfeb61b4461/docs/data/date-pickers/custom-field/custom-field.md#L125))。
- React Aria / Spectrum:欄位外的檢視文字示範 `formatter.formatRange(...)`([DateRangePicker.mdx L300](https://github.com/adobe/react-spectrum/blob/b1e8cf579fcc4cda0031f09d7d4e3bdff299fc3a/packages/@adobe/react-spectrum/docs/datepicker/DateRangePicker.mdx#L300));`DateFormatter.formatRange`「Formats a date range as a string.」([DateFormatter.ts L43-L44](https://github.com/adobe/react-spectrum/blob/b1e8cf579fcc4cda0031f09d7d4e3bdff299fc3a/packages/@internationalized/date/src/DateFormatter.ts#L43-L44))。

本 DS 把「欄位外用 formatRange」收成元件自己的 view 選項,讓 InlineEdit 這類「檢視文字要渲染控件自己的 `mode="view"`、禁止自刻」的消費端(`packages/design-system/src/components/InlineEdit/inline-edit.spec.md` `renderRead` 那一列)不必另組字串;預設關,其他用到 `DatePicker.Range` 的地方畫面不變。

**參數名**【AI 推導,命名 3 重 test】:(1)與同一個元件既有的 `formatOptions` 同一族(都是「交給 Intl 怎麼寫」);(2)同一個詞、同一個意思至少兩家:ECMA-402 `Intl.DateTimeFormat.prototype.formatRange`([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatRange))、React Aria `DateFormatter.formatRange`([DateFormatter.ts L43-L44](https://github.com/adobe/react-spectrum/blob/b1e8cf579fcc4cda0031f09d7d4e3bdff299fc3a/packages/@internationalized/date/src/DateFormatter.ts#L43-L44));(3)全 DS 沒有同名參數,唯一同字是 `packages/design-system/src/components/DateGrid/date-grid.stories.tsx` 範例裡的本地函式,意思相同(把起訖寫成一段字),不是公開 API。Mantine `valueFormatter`([date-picker-input.mdx L59-L60](https://github.com/mantinedev/mantine/blob/8f2ae606f8a37d5971f8315685e7daab44d9fbe2/apps/mantine.dev/src/pages/dates/date-picker-input.mdx#L59-L60))、MUI 自訂 field([custom-field.md L125](https://github.com/mui/mui-x/blob/30c4193c80aaaa0362aad752ae92fbfeb61b4461/docs/data/date-pickers/custom-field/custom-field.md#L125))是「整個換掉格式函式 / 欄位」,不是同一件事,不採這兩個名字。

## 時間面板標題、footer 左右內距 12px、窄視窗改上下排的經過(2026-05-03 → 12-22)

規則留在 `date-picker.spec.md`「行為」。

- **視窗窄於 640px(`sm`)時時間欄改排到月曆下面、與月曆同寬**(2026-12-22【AI 推導:`packages/design-system/src/components/DateGrid/date-grid.spec.md`「Spacing canonical」兩張月曆在同一個寬度改上下排;高度照 `packages/design-system/src/components/Popover/popover.spec.md`「邊界案例」極長內容】):分隔線換到時間欄上緣,欄高同 TimePicker 面板 216。整塊放不下時月曆與時間欄在面板裡一起捲,底部按鈕列固定;打開時停在月曆;點時、分只捲它自己那一欄,面板不跟著跳。單日與 Range 相同。修前照樣左右並排,390 寬時面板右緣在視窗外,「上午 / 下午」與「確定」按不到。閘 `scripts/gates/browser/overlay-placement-invariant.mjs` D 列
- TimePickerSidePanel **header dynamic 顯示當前 active time**(`HH:MM` / `HH:MM:SS`),對齊 Ant `<DatePicker showTime />` panel header(rc-picker TimePanel 標題列顯示目前值,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerPanel/TimePanel/index.tsx#L33-L35;canonical 2026-05-03 v9)。**面板跟欄位同一份 12 / 24(TIME-12H-PANEL(定)2026-11-26)**:user 第三輪決策卡點選「A:12 小時語系時,面板加一欄「上午 / 下午」,時欄改成 1–12;面板標題和空白提示字也用 12 小時」,對話內確認「可以,照 A 做」;24 小時語系不變。12 小時語系(例預設 zh-TW)面板最後多一欄上下午、時欄只列這半天的 `12`、`01`…`11`,標題與欄位同一份時間寫法(「下午2:30」,`range-format.ts` `formatPanelTime`);24 小時語系照舊 `HH:MM`。判斷、欄位順序、上下午的字、世界級對照都與 TimePicker 同一條(`packages/design-system/src/components/TimePicker/time-picker.spec.md`「顯示格式化」的面板 12 / 24 小時);單日與 Range 的面板都經 `resolveTimePanelFormat(locale, resolveDateRangeFormatOptions(true, showSeconds, formatOptions), …)`,`formatOptions` 寫了 `hourCycle: 'h23'` 的面板也是 24 小時。面板寬隨欄數(`packages/design-system/src/components/TimePicker/time-columns.tsx` `timeColumnsWidthClass`,`CalendarTimeContainer` 的佔位讀同一支),12 小時制多上下午一欄、加寬約 80px【AI 推導,列入預覽清單】;空值時標題的「--:--」不變【AI 推導】

- TimePickerSidePanel 結構:**上內距 `var(--field-px)` + h-field-xs flex center + mb-3**(與 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「Caption row alignment canonical」同一個運算式;top 對齊 DateGrid month_caption 同 Y baseline;**bottom = 0,讓 time list 連續延伸到 SurfaceFooter border-t**,對齊 Ant time-picker 「continuous scroll」idiom — canonical 2026-05-03 v10)
- TimePickerSidePanel header **下方無 divider**(對齊 DateGrid month_caption 也無 border-b),DS internal canonical M23 優先於 Ant time-picker header divider 慣例 — 兩 panel 同層級 caption 視覺對稱(canonical 2026-05-03 v10)
- 底部 footer **消費 SurfaceFooter SSOT**(`patterns/overlay-surface`)— border-t + py-tight,**不**自寫 Separator + p-2 + ml-auto wrapper(canonical 2026-05-03 v8)。
  **左右內距覆寫成 12px**(`px-[var(--item-px,var(--field-px))]`,與 `DateGrid` 每張月曆同一個運算式):判準 owner 是
  `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「`SurfaceFooter` 的左右內距要對齊誰」——
  footer 對齊的是**這個浮層的內容左邊界** = **12px**(2026-09-18 user 拍板以原規格的 12 為準;原話(逐字)「我認為就是以原date-picker.spec.md說的12px為主吧?」,對話紀錄 b1e3fe19 第 159724 行)。
  寫法是 `px-[var(--item-px,var(--field-px))]` —— 跟 `DateGrid` 每張月曆**同一個運算式、同一個來源**,
  不是兩個剛好都等於 12 的字面值。實測:chevron 12 = 星期標頭 12 = 日期格 12 = footer 按鈕 12。
  完整脈絡(最外圈 4px 怎麼來的、為何抵銷、上游與同 repo 先例)在
  `packages/design-system/src/components/DateGrid/date-grid.spec.md`「Spacing canonical」(**那裡是 owner,本處不重述**)。
  **不是**「canonical 所以 px-loose」—— 那句話會讓人照抄到沒有 header 的下拉選單裡,
  2026-09-17 就這樣差出 4px(33 vs 29)。
  ✅ **2026-09-18 起兩邊是綁定的,不再是巧合**:footer 與 `DateGrid` 每張月曆的左右讀**同一個運算式** `var(--item-px,var(--field-px))`;
  右側時間欄的上內距跟月曆的上下讀 `var(--field-px)`(2026-12-05 把左右與上下拆開【AI 推導;user 採納,出處見 `packages/design-system/src/components/Calendar/calendar-parts.spec.md`「導覽小月曆」放哪、多寬】);任何容器覆寫 `--item-px`,只動左右。
  機械防線仍在:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs` 量像素、不看寫法,那支閘不得退役

- **needConfirm 獨立於 showTime**(2026-07-05 D4 codify):date-only `<DatePicker needConfirm>` 亦成立,footer 渲染 gate = `showTime || needConfirm`(single 與 Range 一致)——needConfirm 時「確定」是唯一 commit 路徑,漏渲 footer = draft 永遠無法 commit 的死路(2026-07-05 修 single 漏 `|| needConfirm`)

## 日期加時間為什麼不另做元件:各家做法與合併經過(2026-05-02)

規則留在 `date-picker.spec.md`「為什麼用 prop 而非分離 `<DateTimePicker>` 元件」。

世界級對照:**Ant Design 採 prop 模式**(`showTime`);**MUI X 與 Atlassian 反而是分離元件**(`<DateTimePicker>`)。本 DS 採 prop 模式的理由是 M21 prop-variant test(同一個欄位、同一種值,只多時間欄)。Source([來源](https://cdn.jsdelivr.net/npm/@mui/x-date-pickers@8.29.5/DateTimePicker/index.d.ts)、[來源](https://cdn.jsdelivr.net/npm/@atlaskit/datetime-picker@19.4.2/dist/types/index.d.ts)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md#L188)):
- Ant `<DatePicker showTime />`:`https://ant.design/components/date-picker#datepicker-demo-time`(`showTime: true | object`)
- Material X `views={['day','hours','minutes']}` / `format`:`https://mui.com/x/react-date-pickers/date-time-picker/`
- Atlassian `<DateTimePicker>`:`https://atlassian.design/components/datetime-picker/`
- React Aria `granularity`:`https://react-spectrum.adobe.com/react-aria/DatePicker.html#granularity`

理由:
- API surface 一致(同 props 結構,只多 4 個 time-related prop)
- 避免 DateTimePicker / DateTimeRangePicker / DatePicker / DatePickerRange 4 個元件 cross-product
- consumer 從 date-only 升級 datetime 只加 prop,不換元件

歷史(2026-04-21~05-01):曾分離為 `<DateTimePicker>` 在 DataTable 內,2026-05-02 user audit 發現抽象不對(M17 SSOT 違反 + API surface 不一致),合併回 DatePicker showTime。

## `format` 的產品回報、各家對照與命名三題,預設語系從 en-US 改 zh-TW 的影響(2026-11-24 / 12-01)

規則留在 `date-picker.spec.md`「格式化」。

**日期段寫法(函式)`format`(2026-12-01,BL-095;形狀與下列細節【AI 推導】)**:產品回報英文介面要「2026/07/15」—— Intl 沒有「年月日斜線 + 英文連接字」的語系,借 zh-TW 會連跨日的連接字一起變成「至」(en-ZA 則變日在前)。給一支函式寫**日期段**:

- **世界級**:Ant DatePicker `format` 收函式 `type GenericFn = (value: Dayjs) => string;`([index.en-US.md L280-L290](https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/index.en-US.md#L280-L290));FullCalendar 格式函式「This function will receive a date instance and must return a string.」(<https://fullcalendar.io/docs/date-formatting>)。區間連接字另給參數的:Ant RangePicker `separator`「Set separator between inputs」([L264](https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/index.en-US.md#L264))、FullCalendar `formatRange` 的 `separator`「what will be inserted between the two dates」(<https://fullcalendar.io/docs/formatRange>)、MUI X `dateSeparator`「change the separator rendered between the start and end dates」([custom-field.md L27](https://github.com/mui/mui-x/blob/30c4193c80aaaa0362aad752ae92fbfeb61b4461/docs/data/date-pickers/custom-field/custom-field.md#L27));DS 的連接字照舊跟 `locale`(Calendar 既有立場「`locale` 管整串字,區間的連接字也跟它」),所以只開日期段一個參數。
- **參數名**【命名 3 重 test】:(1)與 `formatOptions` / `formatRange` 同一族(都是「怎麼寫」);(2)Ant DatePicker `format`(同上 L280-L290,收字串或函式)、MUI X DatePicker `format`「Format of the date when rendered in the input(s).」(<https://mui.com/x/api/date-pickers/date-picker/>);(3)全 DS 沒有叫 `format` 的參數(匯出的 `formatDate()` 是函式名)。與 Ant 不同處:Ant 帶時間時 `format` 寫整個值,本 DS 只寫日期段(時間段照 `formatOptions` / 語系)。閘 `scripts/tools/date-segment-format-invariant.mjs`。

預設(未傳 `formatOptions` / `locale`)直接組 `YYYY/MM/DD`(locale-independent,對齊 Ant year-first:Ant 預設 `YYYY-MM-DD`,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md#L183;見 date-picker.tsx `formatDate` 註解);這個字面跟預設語系 zh-TW 走 `Intl.DateTimeFormat` 兩位數年月日的輸出相同(`2026/07/15`)。傳 `formatOptions` / `locale` 才走 `Intl.DateTimeFormat`(沒傳 `formatOptions` 時用 `range-format.ts` `DATE_RANGE_DEFAULT_DATE_OPTIONS`,同一份兩位數年月日),只傳 `formatOptions` 時語系用 zh-TW。

**預設語系 zh-TW(2026-11-24)**:user 選「全 DS 日期元件一起改 zh-TW (Recommended)」(選項為 AI 擬;Calendar / DatePicker / TimePicker 同一個預設)。之前是 `'en-US'`:只傳 `formatOptions` 沒傳 `locale` 的欄位,文字從英文變中文(例 `{ year: 'numeric', month: 'long', day: 'numeric' }`:「April 2, 2026」→「2026年4月2日」);什麼格式參數都沒傳的欄位畫面不變。選單裡的日曆(月份標題、星期列)跟同一個語系:2026-12-04 前 DatePicker 沒把 `locale` 交給 DateGrid,不論語系一律英文(「August 2026」「Su Mo」),之後預設是「2026年8月」「日 一」(修成本條;規則見 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「語系」)。

## `disabledDate` 的產品回報、命名三題與「此刻」停用的原文(2026-11-26 / 11-28)

規則留在 `date-picker.spec.md`「不可選日期(`disabledDate`,2026-11-26)」。

`disabledDate?: (date: Date) => boolean`:回 `true` 的那天不可選。單日與 `DatePicker.Range` 都收。產品 canary 回報 C33:不可選日期的樣子與行為早已定好(date-picker.spec.md「Cell state canonical」的 disabled 列、`packages/design-system/src/components/DateGrid/date-grid.spec.md`「Disabled day」),Range 內部也已經用同一條管線把順序不合的日子設成不可選,缺的只是公開參數。

- **命名**:三重測試 —— (1) DS 詞彙:DateGrid 已用 `disabled` 表示「不可選的日子」,DatePicker 的 `disabled` 是整個欄位停用,所以加 `Date` 區分;(2) Ant DatePicker 公共 API 同名同義「disabledDate — Specify the date that cannot be selected」(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/index.en-US.md),Element Plus 同名「The disabled date is set by `disabledDate`, which is a function」(https://element-plus.org/en-US/component/date-picker.html);(3) DS 裡同名的只有 DataTable 日期欄的 `meta.disabledDate`(照這支再多傳一個列)。
- **「此刻」在今天不可選時停用**(定案:user 2026-11-28 對「日期時間選擇面板底下的「此刻」鈕，在今天不能選的時候要不要變成停用」回「好」;BL-027,0.1.0-beta.154):showTime 面板底的「此刻」在 `disabledDate(今天)` 為真時停用 —— 走 Button `aria-disabled`(長相照 `packages/design-system/src/components/Button/button.spec.md`「狀態疊加」表 `aria-disabled` 列、按了不做事、Tab 停得到),Tooltip 說明原因(`packages/design-system/src/components/Tooltip/tooltip.spec.md`「觸發點是停用的控件」);原因的字走 `labels.nowDisabledReason`,預設「今天不可選」【AI 推導,隨 154 審核圖給 user 看】。不帶時間的「此刻」(單日 `needConfirm`、`DatePicker.Range` 不帶時間 —— 區間的「不可選」照上面 Range 那條,順序不合也算)同樣停用、同一個原因(`DatePicker.Range` 也收 `labels`):同一顆鈕、同一個停用規則(`packages/design-system/src/components/Tooltip/tooltip.spec.md`「觸發點是停用的控件」),修前按下會把不可選的今天寫進值(bug 修正,不是 user 原話)。還沒選日就先選時間、而今天不可選時,時間先記著等選日,不拿今天湊成值(同一個 bug 的時間欄那一側)。範例:`date-picker.stories.tsx`「「此刻」停用:門市今天盤點」。

## 週起始日改跟語系之後畫面差在哪(2026-11-24)

規則留在 `date-picker.spec.md`「週起始日」。

日曆面(單日與 `DatePicker.Range` 都是)一週從哪天開始:都收 `weekStartsOn`,規則見 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「週起始日」(實作 `packages/design-system/src/lib/date-locale.ts` `resolveWeekStartsOn`)。預設語系 zh-TW = 週日,所以沒傳 `locale` 也沒傳 `weekStartsOn` 的日曆畫面不變;傳 `locale="en-GB"` / `"de-DE"` / `"zh-CN"` 的,2026-11-24 起日曆面是週一起(之前日曆面一律是 react-day-picker 預設的週日起,不看 `locale`)。產品有「一週從週一開始」這類使用者偏好時,在 app 層把同一個值傳給每一個日期元件的 `weekStartsOn`(不要在個別元件寫死數字,理由見 DateGrid 設計原則「語系與每週第一天」)。日曆面的月份與星期文字也跟 `locale`(上方「預設語系 zh-TW」;規則 `packages/design-system/src/components/DateGrid/date-grid.spec.md`「語系」)。

## 清除鈕每一條修之前的樣子(2026-05-03 → 12-09)

規則留在 `date-picker.spec.md`「Clearable」。

- **清完收起**(單日、日期加時間、區間都是;日曆開著時):由 × 自己收起(`onClear` / `handleClearRange` 呼叫 `setOpen(false)`)。× 的按下不算點外面(`useOwnTreeEvents`,單日 `onInteractOutside`、區間 `onPointerDownOutside`),Radix 不再多關一次。2026-12-09 前單日的「關」是 × 隨清空卸載、Radix 在 document 層找不到它而判成點外面的連帶,區間是 `onPointerDownOutside` 放行 × 的同一個結果
- **清掉打的字**:可打字時 × 一起清輸入框(`setInputDraft('')`、格式錯誤標記一起清)—— 2026-12-09 前靠「值變了 → 同步輸入框」,值本來就空時字清不掉

- **清空只有清除鈕這一條路**:日曆上點 / 按 `Enter` 已選的那天 = **選這一天**(送同一天、照常關閉;`needConfirm` 時照常等「確定」),不是取消選取 —— react-day-picker 單選模式的預設是「再點已選日 = 送 `undefined`」,DS 改用它一起傳來的 `triggerDate`(`date-picker.tsx` 兩處 `onSelect`;BL-041,修前再選已選日日曆不關、值不變;閘 `scripts/gates/browser/datepicker-typeable-open.mjs` E / F 段)
- **鍵盤清得掉**:焦點在清除鈕上按 `Enter` / 空白 = 清除(按鈕自己的行為),**不**打開日曆 —— 觸發欄位的 `onKeyDown` 對「事件來自欄位裡的按鈕」直接放行(Select / Combobox / TimePicker 2026-07-14 已修同一條,本元件 2026-09-30 補:修前這兩鍵被觸發欄位 `preventDefault` 吃掉、改成打開日曆,鍵盤永遠清不掉,實測)
- **清除後焦點**:按鈕隨清除卸載,焦點在它身上時交回欄位(可打字 → 輸入框;否則觸發欄位;區間 → 起始日那顆鈕),不掉到 `body`(`packages/design-system/src/components/Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`,Select / Combobox / TimePicker 同一支)
- **Dual-state sync canonical**(2026-05-03 v10):X 點擊必同時送出空值並清草稿(單日有值時 `''`;Range `[null, null]`),否則 `needConfirm=true`(showTime 預設)且 popover 開著時 `displayValue=draft` 仍顯示舊值,trigger 看起來「沒清」。X 在 trigger 上是 standard clear affordance,不走 needConfirm「等確定」語義 — 立刻 commit + 同步 draft

## 關閉後焦點掉到 `body`、端點鈕念不到日期、端點名從英文改中文的經過(2026-09-30 → 12-01)

規則留在 `date-picker.spec.md`「A11y 預設」。

  placeholder={['入住日期', '退房日期']}   // 雙 placeholder(也是兩顆端點鈕的讀屏名稱);沒傳 = labels / I18nProvider `date-picker.rangeStartPlaceholder` / `rangeEndPlaceholder`(帶時間 `rangeStartDateTimePlaceholder` / `rangeEndDateTimePlaceholder`),預設「開始日期 / 結束日期」(帶時間同字;2026-12-01 BL-128 前寫死英文 Start date / End date;依據見下方「A11y 預設」端點鈕那條)

- Popover content:`role="dialog"`;單一日期 popover 的 PopoverContent 讀屏名稱 = `labels.panelLabel`(DS 預設「日期選擇」),Range popover = `labels.rangePanelLabel`(DS 預設「日期區間選擇」)—— 有 `DatePickerLabels` 文案物件就不寫死讀屏名稱(`packages/design-system/src/lib/i18n/README.md`「Fallback chain」;0.1.0-beta.154 起,預設字與先前寫死的相同)。面板底的鈕與清除鈕的讀屏名稱也在同一份(`now`「此刻」/ `confirm`「確定」/ `close`「關閉」/ `clear`「清除日期」/ `clearRange`「清除日期區間」,0.1.0-beta.158 起;預設字與先前寫死的相同),每個鍵 `labels` prop → I18nProvider `date-picker.<鍵>` → 預設

- Trigger 鍵盤(Space / Enter / ↓ 開啟,可不可以打字都一樣;Esc close + 回焦):單一 DatePicker 的 `<div role="combobox">` 無 native Enter/Space→click、也不認 `↓`,由元件**自建 `onKeyDown`** 開 popover(Radix PopoverTrigger 只 compose onClick;`date-picker.tsx#DatePicker` 觸發點 `onKeyDown` 上方那段註解),Esc 關閉後靠 PopoverTrigger 的 Radix **內建** `triggerRef.focus()` 回焦;**可打字時**外層觸發 div 不可聚焦(焦點站是內層 `<input>`),Radix 還給它 = 什麼都沒還 —— 鍵盤 `↓` 開日曆(焦點進日曆)再按 Esc 收起,焦點掉到 `body`(2026-10-01 實測:修改前的基準樹量到 BODY),改由 `onCloseAutoFocus` 經 `packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener`(沒有觸發點)還給輸入框:鍵盤收起 / 在日曆裡挑日期 → 回輸入框(指標挑的不畫鍵盤框),點外面收起不搶(AI 推導,同 Range 的既有做法;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-date-return);Range 用 native `<button>` onClick 開、只掛 PopoverAnchor(triggerRef 恆 null → 內建回焦 no-op),改由 `onCloseAutoFocus` 交給全 DS 一支 `packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener` 回焦 active 端 button(沒有觸發點 + 非 modal:點外面收起不搶;守 WCAG 2.4.3;2026-09-30 前本元件自己記 `hasInteractedOutside`,判斷相同)

- **Range 端點鈕的讀屏名稱要含已選的值(2026-12-01 bug 修正)**:有值 = 端點名 + 鈕上看得到的那串值(`labels.rangeEndpointValue(端點名, 值)`,預設「{端點名},{值}」,例「開始日期,2026/07/08」;I18nProvider `date-picker.rangeEndpointValue` 可換),沒值 = 端點名。端點名 = 消費端的 `placeholder`,沒傳 = `labels.rangeStartPlaceholder` / `rangeEndPlaceholder`(帶時間 `rangeStartDateTimePlaceholder` / `rangeEndDateTimePlaceholder`),預設「開始日期 / 結束日期」、帶時間同字【AI 推導,證據收斂;2026-12-01 BL-128 決策頁採用】—— Ant zh_TW `rangePlaceholder: ['開始日期', '結束日期']`(<https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/locale/zh_TW.ts#L14>;Ant `getRangePlaceholder` 在 picker='date'(含 showTime)一律落到這一組,沒有另一組日期時間字)、MUI X zhTW `startDate: '開始日期'` / `endDate: '結束日期'`(<https://github.com/mui/mui-x/blob/v9.18.1/packages/x-date-pickers/src/locales/zhTW.ts#L26-L28>);修前寫死英文 Start date / End date,中文畫面讀屏念成「Start date,2026/05/04」。英文字表 `EN_US_LABELS` 照舊 Start date / End date。修前 `aria-label` 一律只給端點名:`aria-label` 先於鈕的內容(accname 1.2 步驟 2D「Otherwise, return the value of `aria-label`.」先於 2F Name From Content,<https://www.w3.org/TR/accname-1.2/>),讀屏念不到已選的日期。依據:WAI-ARIA APG 日期選擇對話框範例,開日曆的鈕「When users select a date, the accessible name is changed to "Change Date, DATE_STRING"」(<https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/>)。閘 `scripts/tools/date-segment-format-invariant.mjs` EP-VALUE / EP-EMPTY / EP-I18N(對照組:改回只用端點名 → 紅)

## Loading 的舊寫法(2026-12-09 訂正後仍寫了一個做不到的選項)

規則留在 `date-picker.spec.md`「邊界案例」。

- **Loading(server-rendered grid)**:DatePicker 為 sync UI 不獨立 own loading。若 consumer 場景需 async date constraint fetch(如後端 disabled-dates list;清單本身經 `disabledDate` 傳入,見「不可選日期」),consumer 應先 disable trigger 直到 fetch 完成,或在 popover 開啟後 body 切成載入狀態:`<Skeleton>`,或具名的 `role="status"` 包 `<CircularProgress>`(近例 `packages/design-system/src/components/FileUpload/file-upload.tsx` 載入分支);有文字解釋時才用 `<Empty icon={<CircularProgress/>} description="…" />`,只有轉圈不得用 Empty(規則住 `packages/design-system/src/components/Empty/empty.spec.md`「禁止事項」第 1 條;浮層內容載入的近親寫法同 `packages/design-system/src/components/Sheet/sheet.spec.md` 邊界案例「Loading(panel content loading)」)。本 spec scope 內不渲 loading state。2026-12-09 前本句寫只有轉圈的 `<Empty icon={<CircularProgress/>}/>`,還指向一個不存在的「panel-body loading SSOT」(稽核 H-04)。
