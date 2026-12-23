# date-grid.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/DateGrid/date-grid.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 名字從 Calendar 改成 DateGrid(2026-04-21)

規則留在 `date-grid.spec.md`「定位」。

- 「定位」第一段:「2026-04-21 從原本的 `Calendar/` 改名為 `DateGrid/`,因為「Calendar」此命名在世界級 DS 慣例專指**事件檢視 canvas**(見 `packages/design-system/src/components/Calendar/calendar.spec.md`),而本元件只是「選日期用的格網」,不做事件呈現。保留 Calendar 名字給 event view 元件是世界級對齊。」

## 日期格狀態表裡夾的修訂經過(2026-05-03 → 2026-12-19)

規則留在 `date-grid.spec.md`「五種 cell state canonical(2026-04-21,AR43 定案)」。

- 「outside」列備註:「(2026-09-07 user 抓圖修正;2026-09-23 加 `:not([data-selected])`,選中是 state、淡字是裝飾)」
- 「outside」列備註末的各家出處(同一批來源在「鄰月日子:一條原則」的表):「[MUI X `DateRangeCalendar.tsx`](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers-pro/src/DateRangeCalendar/DateRangeCalendar.tsx)(`calendars > 1` 時補位格 `opacity: 0`、不吃任何選取樣式,原註解「otherwise the same day would be rendered in two calendars」)/ [Polaris `Day.tsx`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/DatePicker/components/Day/Day.tsx)(`Month.tsx` 把非當月位置當 `null` 交給 `Day`,`Day.tsx` 渲染空的 `EmptyDayCell`)」
- 「range 端點 cell bg」列備註:「圓弧半徑 = button 半徑無錯位;舊版 cell-level bg 圓弧半徑 16px 比 button 14px 大 = 視覺 misalign」
- 「hover(未選中)」列:「(2026-07-07 原記 user 拍板統一〔UD-J26〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269:瞬時 hover 進 primary 家族 = hover 階,FileUpload / Slider thumb hover 同族;base 專屬持續選中與 focus)」
- 「range 預覽框」列備註:「**跨格不閃**:停留日掛在 button 的 mouseenter / mouseleave,格間 4px 縫隙屬於 table、圓外的四個角屬於 td,指標經過這些地方會先 leave 再 enter、整條框卸掉一幀(user 2026-09-23 抓到水平移動到隔日時框會閃一下)—— 現行解法是 DateGrid **只在指標真的離開整張格陣時才轉發 leave**,停在縫裡或可點日子圓外的角裡都算「還在上一天」(不論移得多快多慢、走不走中線;慢慢從縫裡走出去的那條路 2026-09-26 補上 = D1,圓外的角 2026-09-26 補上 = D2)」

## 「組合狀態」的更正經過(2026-07-05 → 2026-12-19)

規則留在 `date-grid.spec.md`「組合狀態(state stacking order)」。

- today + range-middle 那一條:「(2026-07-07 記為 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;」
- hover 被壓制那一條:「(2026-07-05 對照 RDP source 修正舊句「hover ring 仍顯示」)」
- 同上,接在「2026-09-23 user 拍板」之後:「此前這一句被當成「中段 hover 不該有圈」的規則,其實它只是描述套件行為,從未有人拍板」
- 選中日 hover 底色升階那一條:「(2026-07-06 補明文——「選中之上 hover = 同色相升 hover 階」家族,Checkbox / Switch checked hover 同款;code 已有此行為,本句消 spec-code 落差)」

## 「現行機制」第 2–4 條的實測與第一版錯誤(2026-09-24 → 2026-09-26)

規則留在 `date-grid.spec.md`「現行機制(`date-grid.tsx`)」。

   - **角**(2026-09-26 補,D2):在某個**可點日子**的 `<td>` 裡、但不在它那顆圓(button)上。日期是 28px 的圓、放在 28×28 的方格裡,
     圓外的四個角屬於 td、不屬於圓。先前只算縫、把角當成「已經離開」,指標只要沒走在格子正中線上就先清框再補回 ——
     2026-09-26 實測(每步 1px,淺深色相同):偏上 1/4 格 6 步、貼上緣 2px 14 步、貼左緣 2px 14 步、斜穿四格交會處 12 步,
     整條框(17 格)消失;走中線 0 步。09-24 的實測與閘都只走中線,所以沒抓到。
   - 不可點的日子(含它的角)、空白補位格、星期列、格陣之外:都不算,照常清掉。
   - 若整張 DateGrid 被放進別的表格的格子裡,`closest('td,th')` 會找到外面那一格;判斷一律以「那一格在不在本格陣裡」為準,不會把縫誤判成離開。
3. `handleGridMouseOver`:補掉「穿過縫或角之後停在**不可點**的日子、空白補位格或星期列」那條路徑 ——
   disabled 的 button 收不到滑鼠事件、不會再有任何 day enter/leave,沒有這一段的話上一天的預覽框會留著
   (`datepicker-range-preview.mjs`「順序不合(5/3 在開始日之前)不預覽」與「順序不合(5/13 在結束日之後)不預覽」那兩條斷言就是這樣紅的,2026-09-24 實測)。停在縫或角裡不動作(與第 2 條同一支判斷)。
4. `handleGridMouseLeave`(2026-09-26 補,D1,待辦總帳 N54):補掉「**從縫或角直接離開格陣**」那條路徑 ——
   指標離開最外圈那一天時落在縫或角裡,那次 leave 依第 2 條被吞(欠著);接著指標走出 `<table>`,已經沒有任何一天會再收到 leave、
   也沒有 `td` / `th` 會收到 mouseover,預覽框就卡在上一天。實測(2026-09-26 前):從 6/13 每步 1px 往右,經過縫、月曆內距、浮層邊,
   走到浮層外 20px,停 2 秒仍是 5/4→6/13;每步 1–4、8px 都卡住,6、12、20px 或一次跳出去才會清 —— 快慢決定了指標有沒有「停」在縫裡。
   修法:格陣 `<table>` 掛 `onMouseLeave`,**只在有欠著的 leave 時**補送一次(一次跳出去那條路 day button 的 leave 已照常轉發,不重送)。
   這是上面那句判準「只在指標真的離開整張格陣時才清」本來就要的,缺的只是實作:MUI X 同時掛了「容器 `onMouseLeave` 清除」
   ([DateRangeCalendar.tsx#L481-L486](https://github.com/mui/mui-x/blob/v9.14.0/packages/x-date-pickers-pro/src/DateRangeCalendar/DateRangeCalendar.tsx#L481-L486)
   `onMouseLeave: () => setRangePreviewDay(null)`),2026-09-24 照 MUI 做「縫裡不清」時沒一起做這一半。
   兩張月曆並排時每張各是一張格陣:兩張之間的空白算離開(`packages/design-system/src/components/DatePicker/date-picker.spec.md`「滑鼠離開**日期格區**」)。
   縫與角裡照亮(維持上一天)不變;「偏離中線橫越時仍會閃」(D2)由第 2 條的「角」解決。
   閘:`scripts/gates/browser/datepicker-range-preview.mjs`「慢慢移出」段(`exit` 家族,含對照組;(c) 路線貼上緣 2px,先穿過角再出去)。

## `AnchoredMonthGrid` 第一版寫在 render 裡

規則留在 `date-grid.spec.md`「現行機制(`date-grid.tsx`)」。

⚠️ `AnchoredMonthGrid` **必須定義在 module 層**。第一版寫成 render 內的 inline 箭頭函式,
每次 render 都是新的 component type → React 把整個格陣 unmount 再 mount → RDP 內部 effect 重設 state →
`Maximum update depth exceeded`(React #185),storybook 整個 DatePicker range 故事白畫面。

## 縫與角裡點擊的決定出處

規則留在 `date-grid.spec.md`「縫與角裡的點擊(2026-09-26)」。

**來源**:
- 決定:待辦總帳(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`)N54 建議 ①
  「預覽亮著的任何位置、包括縫,點下去就得到正在預覽的值」(`:229`,AI 措辭);2026-09-26 同意批次 `:105` ——
  「日期縫與角」列在 user 沒點名、依「其餘都照建議做嗎」的問法理解為照建議做的四項裡(總帳原文標為 AI 判讀、回報時明講);
  實作的兩句「在縫或角裡點下去 = 確認正在預覽的那一天」「日期圓圈外的角滑過去不再閃」是 **AI 的措辭**,不是 user 原話。
- 原則:user 2026-09-26(總帳 `:225`,逐字)「我滑到某個區塊但不是滑到文字上但文字卻變色了，此時表示產生了樣式變化，儘管沒滑到文字上，此時點擊也應該要有反應，我的意思是這樣」;
  同意改寫原則見 `:65`(「1. 我同意」)。框亮著時,縫與角正是「滑過有變化」的位置。

## 間距、標頭、週起始日、語系、讀屏文案裡夾的修訂沿革(2026-05-03 → 2026-12-11)

規則留在 `date-grid.spec.md`「Spacing canonical(2026-05-03 v8)」。

- 「Spacing canonical」最外圈 border-spacing 那一條:「這 4px **從來沒有人決定過**(2026-09-18 查 git 全史:原規格只說「四邊對稱 12px」),是 `border-separate` 的副作用。」
- 同節「上游也不外溢」:「`react-day-picker` 自己是 `border-collapse: collapse`,其 457 行 `style.css` 裡 `border-spacing` 出現 **0 次**。」
- 同節「Caption row alignment canonical」:「(2026-12-11 前這行寫 `pt-3`,實作 2026-09-18 起讀 `var(--field-px)`)」
- 「Nav button canonical」單月列:「(不新增地標;2026-12-04 前沒有地標)」
- 同節多月列:「(2026-12-04 定案;user「如果確認mui也是照妳建議的那樣，那就照你建議」,協調者查證條件成立:MUI X 區間標頭 `isPreviousHidden={monthIndex !== 0}`、`isNextHidden={monthIndex !== calendars - 1}`,<https://github.com/mui/mui-x/blob/b0f636ad9f90d8ba4f4e9f3f1d15478db538e1f9/packages/x-date-pickers-pro/src/PickersRangeCalendarHeader/PickersRangeCalendarHeader.tsx#L72-L84>)」
- 同節 Icon 顏色:「2026-12-01 起不透明,BL-141」
- 同節 `children` 那一條:「(2026-05-03 v8 抓到 bug)」
- 「週起始日」規則:「2026-12-04 前跟 react-day-picker 的預設 en-US,同為週日」
- 同節「不讀 date-fns」:「2026-11-24 前 DateGrid 照 react-day-picker 預設讀物件裡的值,傳 `locale={zhTW}` 沒傳週起始日的月曆是週一起,之後是週日起。」
- 同節「依據」:「user 2026-11-24 先問「你確定中文語系的起始通常預設都是週日？世界級的設計是這樣？」,看過 CLDR 實測後選「跟語系的 CLDR (Recommended)」(選項為 AI 擬);決策總帳更正 #2「全 DS 以 Intl(CLDR)為準」(AI 判定,後由 WS(定) user 選「跟語系的 CLDR (Recommended)」確認)。」
- 「語系」:「**為什麼改**:DatePicker 的 `locale` 是語系字串,2026-12-04 前沒交給 DateGrid,選單裡的日曆不論語系一律英文,與預設 zh-TW 不符(BL-182 前置)。」
- 「A11y 預設」顯示的月份被換掉:「163 之前焦點落到 `<body>`,鍵盤使用者下一次 Tab 從頁首重來。」
- 同節 SR 文案:「對齊 2026-07-04 全庫 SR label 中文 canonical」
- 同節 SR 文案:「0.1.0-beta.158 起;預設字與先前寫死的相同」
- 同節讀屏名稱裡的日期:「2026-12-01 前固定 zh-TW,傳英文語系時畫面英文、讀屏仍念中文日期」
