---
component: TimePicker
family: 4
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isInputLike
benchmark:
  - Ant Design TimePicker: github.com/ant-design/ant-design/tree/master/components/time-picker
  - MUI X Date Pickers (Time): github.com/mui/mui-x/tree/master/packages/x-date-pickers
---

# TimePicker 設計原則

## 定位

TimePicker 是**單一時間**(時/分/秒)輸入與顯示元件,對齊 Ant Design `<TimePicker>` API 風格(source: [github.com/react-component/picker/src/PickerInput/SinglePicker.tsx](https://github.com/react-component/picker/blob/master/src/PickerInput/SinglePicker.tsx)),但視覺與互動走本 DS 設計語言。

**Layout Family**:**Family 4(Field control layout)**,視覺對齊 Family 1(Menu item)。見 `patterns/element-anatomy/element-anatomy.spec.md`「Field Composition(不在 family 但相關)」段。

**實作基礎**:
- **Trigger**:`<div role="combobox">` + `fieldWrapperStyles`(視覺 = Input wrapper)。**不用 `<button>`**:裡面有清除鈕,會變成按鈕包按鈕(nested-interactive),同 Select / Combobox。鍵盤開啟由 trigger 自己的 `onKeyDown` 補(見「鍵盤」)—— Radix PopoverTrigger 在 `asChild` 下不補
- **Popup**:`<Popover>`(消費 `patterns/overlay-surface/` 的 surface chrome)
- **Panel 主體**:**自建** 2–4 欄 column picker(欄數見「Panel 寬度」),**不引入第三方 time library**,視覺與交互由本 DS 擁有;結構對齊 Ant Design([rc-picker TimePanel](https://github.com/react-component/picker/tree/master/src/PickerPanel/TimePanel))

---

## Controlled-only rationale(Dim 26)

時間採 controlled-only。外層持有已選時間，面板的 `draft` 只在編輯期間有效。家族狀態分工與擴充條件見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

### Open-pair rationale:defaultOpen + onOpenChange,無 controlled open(2026-06-12 deep-audit R2 補)

初始展開與關閉通知的家族規則見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

面板每次展開都用目前的 `value` 初始化 `draft`。沒有值時從 00:00 起反白,選了任一格才送出;直接按「確定」欄位仍是空的。什麼時候送出見「驗證時機」。開關都經過 `time-picker.tsx` 的 `setOpen` 通知 `onOpenChange`，避免殘留草稿或讓表格停在編輯狀態。

---

## 何時用

| 情境 | 範例 |
|------|------|
| 會議排程時間 | Calendar event 的 start / end time(常 minuteStep=15) |
| 航班 / 公車時刻 | 起飛時間、發車時間(HH:mm) |
| 營業時間 / 工作時間 | 店家開放時間、員工排班上下班 |
| 提醒 / 鬧鐘時間 | Reminder time picker(秒無意義,showSeconds=false) |

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 同時需要日期 + 時間 | **`<DatePicker showTime>`**(`../DatePicker/date-picker.spec.md`「showTime」;那裡沒有停用時段的參數) | TimePicker 本身不帶日期;不要並排一個 DatePicker 加一個 TimePicker |
| 時間範圍(from-to) | **兩個 `<TimePicker>`** 並列 | 見「為何無 Range(MVP)」 |
| 純文字時間輸入(秒有意義的科學測量) | `<Input>` + mask / regex validation | TimePicker 的 column UX 不適合大量精確輸入 |
| 倒數計時 / 相對時間 | 自行渲染 `MM:SS` 倒數 | TimePicker 是 wall-clock time,不是 duration |

---

## API

```tsx
<TimePicker
  value={time}                   // ISO "HH:mm" or "HH:mm:ss" | null
  onChange={setTime}
  size="sm" | "md" | "lg"        // 對齊 field-height family,default md
  mode="edit" | "view" | "readonly" | "disabled"   // view = 純展示值(DataTable cell 用)
  disabled={boolean}
  error={boolean}
  clearable={boolean}
  placeholder="請選擇時間"
  showSeconds={boolean}          // 預設 false(時 / 分;12 小時語系另加上下午欄,欄數見「Panel 寬度」)
  minuteStep={1 | 5 | 10 | 15 | 30}   // 會議常用 15
  secondStep={1 | 5 | 10 | 15 | 30}   // showSeconds=true 時生效
  disabledTime={(parts) => ({    // 動態禁用某些時/分/秒
    disabledHours: [...],        // 0–23,面板寫 12 小時也一樣(中午 12 點 = 12、半夜 12 點 = 0)
    disabledMinutes: [...],
    disabledSeconds: [...],
  })}
  endIcon={Clock}                // 預設 Clock,傳 null 關閉;點了會開浮層的指示圖示一律放尾端,同 DatePicker
  locale="zh-TW"                 // 預設 'zh-TW'(DS 日期元件共用的 DEFAULT_DATE_LOCALE)
  formatOptions={{ hour: 'numeric', minute: '2-digit' }}   // 預設值(showSeconds 時再加 second: '2-digit';12 / 24 跟語系,見「顯示格式化」)
/>
```

### Value 格式

**Value 是 ISO time string**(`"HH:mm"` 或 `"HH:mm:ss"`),local-time 語義(不帶時區 / 不帶日期)—— 對齊 DatePicker 家族的「value = ISO string」策略,consumer 不需持有 Date object。

### 顯示格式化

**View 走 `Intl.DateTimeFormat`**(跨 locale 統一、12h/24h 支援)。`formatOptions` 透傳進去。

**預設語系 zh-TW**:Calendar / DatePicker / TimePicker 同一個預設(`../../lib/date-locale.ts` `DEFAULT_DATE_LOCALE`),決定見 `../DatePicker/date-picker.spec.md`「格式化」。上下午的字也跟語系:傳了 12 小時制 `formatOptions` 卻沒傳 `locale`,顯示「下午02:30」,不是「02:30 PM」。

**時間 12 / 24 跟語系(DATE-TIME(定)2026-11-26)**:沒傳 `formatOptions` 時顯示 =「時(不補零)+ 兩位數分」,`showSeconds` 再加兩位數秒【AI 推導】,12 / 24 小時交給語系(CLDR 依地區):zh-TW「下午2:30」、en-US「2:30 PM」、en-GB「14:30」。DatePicker 帶時間的顯示、Calendar 月格的開始時間是同一份(`../DatePicker/range-format.ts` `resolveTimeFormatOptions`)。user 點選「時間跟語系(12 / 24)、日期一律補零,兩者都能單獨覆寫」(選項文字由 AI 擬;原話見 `../DatePicker/date-picker.spec.md`「區間檢視合併(formatRange)」日期寫法)。要固定 24 小時,`formatOptions` 傳 `{ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }`。

**面板的 12 / 24 小時(TIME-12H-PANEL(定)2026-11-26)**:user 第三輪決策卡點選「A:12 小時語系時,面板加一欄「上午 / 下午」,時欄改成 1–12;面板標題和空白提示字也用 12 小時」,對話內確認「可以,照 A 做」;24 小時語系不變。規則:
- **判斷與欄位裡的字同一份**:欄位寫法(沒傳 `formatOptions` = 上段的預設時間寫法)交給 `Intl.DateTimeFormat`、讀回它實際用的 `hourCycle`,`h11` / `h12` = 12 小時制(`../DatePicker/range-format.ts` `resolveTimePanelFormat`)。所以 `formatOptions` 寫了 `hourCycle: 'h23'` 的面板也是 24 小時,欄位與面板不會一個 12 小時、一個 24 小時。
- **12 小時制的面板**:時欄只列目前這半天的 12 個時,寫 `12`、`01`…`11`(值仍是 0–23,`clockHourValues` / `clockHourLabel`);最後多一欄上下午,字取這個語系 `formatToParts` 的 dayPeriod(zh-TW「上午 / 下午」、en-US「AM / PM」,不寫死任何語言);切上下午時,時留在鐘面同一格(下午 2 點 ↔ 上午 2 點,`hourWithPeriod`),那一格剛好被 `disabledTime` 停用就改選那半天第一個可選的時;那半天 12 個時全部停用時,上下午那一格也停用。
- **上下午欄排在最後**【AI 推導 2026-11-26】:時 → 分 →(秒)→ 上下午,同 [rc-picker(Ant 的面板)](https://github.com/react-component/picker/blob/master/src/PickerPanel/TimePanel/TimePanelBody/index.tsx) 的欄序。開面板時焦點照舊落在第一欄(時)。
- **空白提示字**(不傳 `placeholder` 時):24 小時 `HH:MM` / `HH:MM:SS`;12 小時照這個語系預設時間寫法的段落順序,上下午段寫成兩個字並列 —— zh-TW「上午/下午HH:MM」、en-US「HH:MM AM/PM」(`timePlaceholder`)【AI 推導 2026-11-26】。

**數字等寬(`tabular-nums`)**:觸發欄位與各 mode 顯示的時間值,跟下拉時間欄(`time-columns.tsx`)同一個寫法,寬度不隨字型的數字寬度變 —— 不然兩個欄位並排時「22:00」比「10:00」寬,窄欄位還會被截斷【AI 推導 2026-11-17】。

---

## 尺寸

| size | field-height(md density) | Icon | 字體 |
|------|--------------------------|------|------|
| sm | 28px(`h-field-sm`)| 16px | text-body |
| md | 32px(`h-field-md`,**預設**)| 16px | text-body |
| lg | 36px(`h-field-lg`)| 20px | text-body-lg |

**field-height family 成員**,default = md(與 Button / Input / DatePicker 共享),完整 density-aware 值(lg density: sm=32 / md=36 / lg=40)見 `tokens/uiSize/uiSize.spec.md`。

---

## Panel 視覺規則

Panel 展開後的 column picker 結構(12 小時制,例 zh-TW;24 小時語系沒有上下午欄、時欄是 00–23):

```
┌─────┬─────┬──────┐
│  12 │  00 │ 上午 │  ← 每欄各自捲動,選中項灰底
│  01 │  15 │▓下午▓│    上下午欄排最後(時 → 分 →(秒)→ 上下午)
│▓02▓│▓30▓│      │
│  03 │  45 │      │
├─────┴─────┴──────┤
│  [此刻]    [確定] │  ← footer(固定)
└──────────────────┘
```

欄上方沒有看得到的「時 / 分 / 秒」標題,那幾個字只當 listbox 的 `aria-label`。

### 欄內 item 狀態(對齊 SelectMenu canonical,**非 DatePicker**)

| State | 視覺 | Token |
|-------|------|-------|
| 正常 | 置中文字 | `text-foreground` |
| hover | 灰底 | `hover:bg-neutral-hover` |
| **selected** | **灰底**(非藍底,滿欄矩形填色 `w-full`,無圓角) | `bg-neutral-selected text-foreground` |
| selected × hover | 灰底**釘住不變**(item-anatomy「選中列 × 滑鼠 hover」) | `hover:bg-neutral-selected` |
| disabled(`disabledTime`) | 灰字 | `text-fg-disabled cursor-not-allowed` |
| disabled × hover | 不給回饋,維持透明底 | `hover:bg-transparent` |
| selected × disabled(× hover) | 選中灰底 + 灰字;滑過**維持選中灰底**(停用不給回饋 = 釘在自己的靜止底色,不是變透明) | `bg-neutral-selected text-fg-disabled`,hover 沿用 `hover:bg-neutral-selected` |

**為什麼 selected 走 neutral 非 primary**:TimePicker panel 是「**列表選中**」—— 在時 / 分 / 秒的選項間切換,跟 `SelectMenu` / `MenuItem` 同一種(單選 list → `bg-neutral-selected`),使用者看到的是同一套選取語言。日期選中用藍底的理由見 `../DatePicker/date-picker.spec.md`「Cell state canonical」。

值不在步進上(例:每 15 分一格、值是 07 分):欄位照顯示原值,該欄沒有選中的格。

### Spacing + 結構(2026-04-21 canonical,2026-04-21 window width 修正)

- Footer 的「此刻」用 `tertiary`,跟 DatePicker 日期時間面板的「此刻」同長相(user 2026-12-22「03-012 都用tertiary」)
- Footer 消費 `<SurfaceFooter>`,左右內距經 `className` 收回 `--layout-space-tight`(12px;浮層鎖 `data-layout-space="md"`,不隨頁面密度變)。**本元件是「footer 對齊浮層內容左邊界」那條規則的唯一例外**(判準 owner:`../../patterns/overlay-surface/overlay-surface.spec.md`「`SurfaceFooter` 的左右內距要對齊誰」):時 / 分 / 秒是**置中的數字欄、欄本身零內距**,沒有內容左邊界可以對齊,所以這是**面板自己的內距**,與同一顆 footer 的 `py-tight` 成對
- 「此刻」靠左、「確定」靠右(「此刻」`mr-auto`)
- 寬度見「Panel 寬度」。**不放「:」**;欄與欄之間一條 `border-divider` 直線(最後一欄沒有)
- Scrollable list 用 **`<ScrollArea>`**(跨 OS 捲軸一致),不 raw `overflow-y-auto`
- **Scroll-into-view**:mount = `behavior:'auto'`(避閃爍),後續 `value` 變更 = `behavior:'smooth'`(讓選取移動保持可追蹤;系統設「減少動態」時直接到位)。SSOT 在 `time-columns.tsx` `TimeColumn` useEffect
- **連點只算一下**:選中的那一格會捲到中間,滑鼠底下就換成別格;連點的第二下以後落在別格上 → 不選,所以雙擊 08 就是 08。次數用瀏覽器給的(`MouseEvent.detail`),判斷共用 `../../lib/press-run.ts`。依據:微軟設計指引,使用者可能以為要雙擊的,雙擊當成一次單擊(出處見 `../TreeView/tree-view.spec.md`「連點保護」)【AI 推導】。閘 `scripts/gates/browser/picker-open-invariant.mjs` time-twice
- 每 item **`h-field-sm`(28px @ md / 32px @ lg)對齊 DatePicker date cell**(跨 picker 視覺一致)
- Panel 容器高 `h-[216px]`(含 footer);扣掉 footer,可捲動的列高約 163px(@ md,約可見 5–6 個 item)

### Panel 寬度(固定容器寬,隨欄數切換)

**Panel 容器固定寬度,欄位 `flex-1` 等分該寬度**(`time-columns.tsx` `timeColumnsWidthClass(showSeconds, clock)`;DatePicker showTime 的面板佔位讀同一支):

| 模式 | 欄數 | TimeColumns 容器寬 | 每欄寬(`flex-1` 等分) |
|------|------|------|------|
| 24 小時語系 HH:mm(預設 showSeconds=false)| 2 欄(時 / 分)| `w-40` = **160px** | ~80px |
| 24 小時語系 HH:mm:ss(showSeconds=true)| 3 欄(時 / 分 / 秒)| `w-60` = **240px** | ~80px |
| 12 小時語系(例預設 zh-TW)| 3 欄(時 / 分 / 上下午)| `w-60` = **240px** | ~80px |
| 12 小時語系 + showSeconds | 4 欄(時 / 分 / 秒 / 上下午)| `w-80` = **320px** | ~80px |

**每欄固定約 80px,面板跟著欄數變寬變窄**:單欄的可點面積不被壓縮,兩欄的面板也不會留一大片空白;12 小時制多出的上下午欄同樣約 80px【AI 推導 2026-11-26】。寬度變化只移動面板位置,不影響它跟觸發欄位的對齊(Popover 的 side / align / collisionPadding)。

---

## 鍵盤

| 按鍵 | 行為 |
|------|------|
| 點 trigger | 開 Panel |
| Enter / Space / ↓(focus 在 trigger)| 開 Panel(APG select-only combobox 範例的開啟鍵,trigger 顯式 `onKeyDown`)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/combobox/examples/combobox-select-only.html#L102-L131)) |
| Esc | 關 Panel(已選的值留著 —— 選取當下就送出了,不是放棄) |
| Tab | 焦點在 column 間移動(時 → 分 →(秒)→(12 小時制的上下午欄),上下午欄與其他欄同一套 ↑ / ↓ / Home / End);欄拿到鍵盤焦點時,框畫在目前選中的那一格(`aria-activedescendant` 指到的 option,selection-follows-focus;owner = focus-canonical「問題一之二」A 類「框畫在被指到的項目上」),不畫容器整圈 |
| ↑ / ↓ | 欄內上下選(每次移動即 commit,無 highlight 中間態);目前的值不在步進上時,到上 / 下一個列得出來的值(分 37、步進 15:↓ 45、↑ 30) |
| Home / End | 跳該欄首 / 尾 enabled 值 |

`Esc` 一次只關一層、關了之後焦點去哪見 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」。

---

## 狀態行為

### Mode / Error / Disabled / Readonly
詳見 `../Field/field-controls.spec.md`(共用規則)。

### Empty 值
`value={null}` / `value=""` / `value=undefined` 都視為空;畫什麼見「邊界案例」Empty(no value)。

### 驗證時機
- **每次欄位選取(時 / 分 / 秒任一改變)當下即 commit value 給 `onChange`**(eager commit,非 OK 才送)。OK 鈕(「確定」)只負責關閉 Panel,不另行 commit。DatePicker 帶時間又不需確認時,面板右下那顆是同一條、同一個樣子(`../DatePicker/date-picker.spec.md`「行為」)。`此刻` 按鈕則一次 commit 當前時間並關閉 Panel;依 `minuteStep` / `secondStep` 取最近一格,不跨小時
- **產品晚一點才存完**(值過一會兒才換):面板先照最後選的那個畫,下一欄接著它改,先送的那幾次陸續到了也不換回去。到的值不是自己送的(別人改了、產品改寫過)就換成它;收起再打開從目前的 `value` 開始,產品不收時看到真的值。欄位上的字一直是 `value`【AI 推導 2026-12-26】。DatePicker 不需確認時同一條(`use-late-pick.ts`)
- `disabledTime` 在 Panel 開啟時套用(selected hour 改變會重算 disabledMinutes);停用的時刻不寫進值:換了時之後原本的分變成不可選、或空值的起點 00:00 不可選時,落到第一個可選的(同切上下午那條),「此刻」落在停用的時刻時按不得,滑過 / 聚焦顯示原因「現在的時間不可選」(做法同 DatePicker,`../DatePicker/date-picker.spec.md`「不可選日期」)。那個值不可選就停用,同 [rc-picker(Ant 的面板)](https://github.com/react-component/picker/blob/ce15063aee1c9dde9155fa98531d0a14d93360f7/src/PickerInput/Popup/Footer.tsx#L73-L91)、[Element Plus](https://github.com/element-plus/element-plus/blob/2d4feb2952e68bc07a2a109fdda0ab3f2ff47b07/packages/components/date-picker-panel/src/date-picker-com/panel-date-pick.vue#L212)、[MUI X 捷徑](https://github.com/mui/mui-x/blob/4dd2a2eb1ab206288b2095a99a0117adf9c20bb4/packages/x-date-pickers/src/PickersShortcuts/PickersShortcuts.tsx#L85);三家都不附原因,原因那句字是【AI 推導】,附法照 `../Tooltip/tooltip.spec.md`「觸發點是停用的控件」
- 選了也沒有時刻可用的那一格一樣停用:某個時底下的分全部停用,那個時就停用(分底下的秒同一條),滑鼠點不到,`↑` `↓` 與 `Home` / `End` 都跳過。`disabledTime` 只給了分、沒把那個時列進 `disabledHours` 也一樣【AI 推導:同「顯示格式化」那半天 12 個時全部停用時上下午那一格也停用】
- 手上的值本身就停用時(舊資料,或規則後來才收緊),改其中一欄,停用的那幾欄落在往前最近的可選,往前沒有才落到第一個可選的:只開 9–17 點、存著 20:20,分改成 21 → 17:21,不是 09:21【AI 推導:逐欄往前找,做法同 [rc-picker(Ant 的面板)](https://github.com/react-component/picker/blob/ce15063aee1c9dde9155fa98531d0a14d93360f7/src/PickerPanel/TimePanel/TimePanelBody/util.ts#L14-L32)】
- form-level 必填驗證 → 外層 `<Field>` + `<FieldError>` 承擔

### Loading
N/A — TimePicker 是純同步輸入,沒有 loading state。停用時段要從後端抓時,由 consumer 先停用欄位,抓完再打開。

---

## A11y 預設

**Focus**:欄位外框的焦點指示照 `../Field/field.spec.md`「A11y 預設」Focus 段(閘 `virtual-cursor-modality-invariant.mjs` G / H 段)。面板開啟時焦點進到欄位 listbox(浮層殼不畫框,@focus-suppress A),選項的鍵盤游標由項目自己的內描邊承擔。打開時焦點去哪、開著點欄位關不關(不能打字 → 切換)、清除 × 清完收起,全欄位家族一條,住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。

- trigger `role="combobox"`,在 `<Field>` 內時以 `aria-labelledby` 指向 field label(`fieldCtx.labelId`)
- **Standalone(無 `<Field>` 包裹)accessible name**:consumer **必須**自帶 `aria-label` 或 `aria-labelledby`(同 DatePicker),否則 `role="combobox"` 是沒有名稱的控件;DS 不塞泛用名稱(如「時間」),免得蓋掉具體語意(如「會議開始時間」)。Field 內自動接線;同一個 Field 放兩個(開店 + 打烊)時各給 `aria-label` 才分得出來(`../Field/field.spec.md`「一個 Field 放一組控件」)。Panel 本體(Popover dialog)自帶 `aria-label="選擇時間"`,與 trigger name 職責分離
- Panel 開啟時 trigger `aria-expanded="true"` + `aria-haspopup="dialog"`
- 每欄 `role="listbox"`(`aria-label` 為 `時` / `分` / `秒`,12 小時制的上下午欄為 `上下午`【AI 推導 2026-11-26】;讀屏文字中文,同全庫 SR label),item `role="option" aria-selected`
- Screen reader 經 trigger 的 label + 內層可見值文字朗讀目前選取時間(目前值以可見 `<span>` 呈現,無額外 `aria-valuetext`)

---

## Dismiss / Clear 規則(對齊 `packages/design-system/ds-canonical/references/props-naming.md` callback canonical)

- **關閉 Panel** → `onOpenChange(false)`(Popover 內建)/ outside click / Esc —— 這是 **overlay close**,不是 `onClear`
- **清空值** → `clearable={true}` 在 trigger 的 endAction slot 顯示 `X`(`ItemInlineActionButton`;不用帶文字的按鈕,見「禁止事項」),點擊 `onChange("")`。按鈕隨清空卸載,焦點在它身上時交回觸發欄位,不掉到 `body`(`../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`,Select / Combobox / DatePicker 同一支)
- **表單接線**(`../Field/form-validation.spec.md`「可執行層:`useFormValidation`」v1 邊界 (a)):consumer 的 `onKeyDown` / `onBlur` 先跑再走元件的;`name` 掛在可聚焦的觸發欄位(規則 8 聚焦);**觸發欄位 + 面板 = 同一個欄位**(`../../lib/composite-field-focus.ts`),開面板焦點搬進面板不算離開,必填錯誤不會在還沒選時間時就長出來

---

## 為何無 Range(MVP)

需要 from-to 時間範圍時,用**兩個 `<TimePicker>` 並列 + 中間 `<ArrowRight>`**。內建 Range 先不做(Ant 有 `TimePicker.RangePicker`,[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/date-picker/generatePicker/generateRangePicker.tsx#L172-L177)):大部分「時間範圍」是**營業時間 / 會議時段**,兩個 TimePicker 語意更清晰。出現大量 Range 需求(如 shift 排班表)時再抽 `<TimePicker.Range>`,API 對齊 DatePicker.Range。

---

## ColorMatrix 說明(兩層 SSOT)

`ColorMatrix` story 只列面板選項這一層,不另定義顏色:
- **面板選項**:選中用 `patterns/element-anatomy/item-anatomy.spec.md` 的 `bg-neutral-selected`(非 `bg-primary`,見「欄內 item 狀態」)
- **欄位外框**:跟所有輸入欄位相同,看 Field 設計規格的 `ColorMatrix`(規則住 `../Field/field-controls.spec.md`),這裡不重複列

## 為何無 StateBehavior

TimePicker 沒有自己的狀態行為,再寫一份只會跟來源漂移:trigger 的 focus / invalid / disabled / readonly 繼承 `../Field/field-controls.spec.md`「Mode」,panel 內 item 的 hover / selected / disabled 走 `patterns/element-anatomy/item-anatomy.spec.md`「選擇 / 狀態視覺規則」,開關由 Popover primitive 處理。

對應 anatomy story:保留 `Overview` + `Inspector` + `ColorMatrix`(只列面板選項) + `Accessibility` + 元件特有 `PrecisionMatrix`(精確到分 / 到秒、12 / 24 小時)。Field-level state 見 Field 展示 `ValueInsteadOfControl` + field-controls.spec.md;panel item-level state 見 SelectMenu / MenuItem 的對應 story。

---

## 常見誤解

- 「按確定才送出」→ 錯,見「驗證時機」
- 「value 可傳 Date object」→ 不可;家族統一 ISO time string(見「Value 格式」)

## 禁止事項

- ❌ 不要在 TimePicker 內部直接顯示日期——那是 DatePicker 的語義
- ❌ `minuteStep` / `secondStep` 只收 1 / 5 / 10 / 15 / 30(型別擋),不繞過型別設 7 / 11 / 13 這類非整除值——會出現 00 / 07 / 14 / 21…,不符時間習慣
- ❌ 不要自刻 `<input type="time">`——瀏覽器原生 UI 跨 OS 不一致,違反 DS「跨 OS 視覺一致」原則
- ❌ Clear button 用帶文字 label 的 Button(clear X 是 icon-only 的 Inline Action,見 `patterns/element-anatomy/inline-action.spec.md`「Real case 表(所有 DS 用法一覽)」的 clear X 列)

---

## 邊界案例

- **Disabled**:照 Field(`text-fg-disabled`、不開 picker、時間格式維持)。唯讀、停用的時間放不下時單行截斷、滑過看全文(同 DatePicker;BL-1378)。顯式 `mode` 優先於 `disabled` prop(`useResolvedFieldMode`):`mode="view"` 同時傳 `disabled` 仍照 view 畫,要停用的樣子就寫 `mode="disabled"`。
- **Empty(no value)**:編輯時 trigger 顯 placeholder;**未傳 `placeholder` 時 default = 格式遮罩**(見「顯示格式化」空白提示字),非固定文案。`null` 在檢視、唯讀、停用時都顯半形 `-`(`EMPTY_DISPLAY`,`text-foreground`;停用是 `text-fg-disabled`),同 Input;停用時要改畫自己的提示字 → `../Field/field-controls.spec.md`「null / undefined 值」。
- **Empty(disabled all times)**:極端場景(`disabledHours` / `disabledMinutes` 覆蓋全範圍),panel column 全 disabled,鍵盤焦點停留無導覽目標。
- **Panel 開啟中外部 value 變更**:controlled 單向資料流——欄位選中即時反映新 value(到的是自己先前送出的值時除外,見「驗證時機」),並 scroll-into-view(`behavior:'smooth'`,mount 後的變更;見「Spacing + 結構」的 Scroll-into-view 條)。
- **Dark mode / density**:走 Field + Popover SSOT 自動 adapt;面板每格高 `h-field-sm`,隨密度縮放。

---

## 相關

- `../DatePicker/date-picker.spec.md` — 日期選擇,TimePicker 姊妹元件,API 風格對齊
- `../Input/input.spec.md` — Field control 基礎
- `../Field/field-controls.spec.md` — Mode / size / error 共用規則
- `../Field/form-validation.spec.md` — 驗證時機
- `../../patterns/element-anatomy/inline-action.spec.md`「Real case 表(所有 DS 用法一覽)」 — clear button 規則(clear X = Inline Action)
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/time-picker.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `date-picker.spec.md`
