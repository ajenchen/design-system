---
component: Switch
family: self-contained
variants: {}
sizes:
  sm:
    when: "form field-height 28 / compact chrome / dialog / panel context"
  md:
    when: "default general UI"
  lg:
    when: "prominent CTA / stakeholder-facing surface;不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)"
traits:
  - hasSizes
  - hasInteractiveStates
  - isSelectionSingle
benchmark:
  - Radix Switch primitive: github.com/radix-ui/primitives/tree/main/packages/react/switch
  - MUI Switch: github.com/mui/material-ui/tree/master/packages/mui-material/src/Switch
  - Carbon Toggle: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Toggle
  - Ant Design Switch: github.com/ant-design/ant-design/tree/master/components/switch
---

# Switch 設計原則

## 定位

Switch 是**即時套用的布林開關**——切換即生效。心智模型是實體開關:「我現在要打開 / 關閉這個功能」,像牆上的電燈。尺寸、標籤、停用、唯讀、錯誤的共用規則 → `../SelectionControl/selection-item.spec.md`「三個元件共用」;本檔只寫 Switch 的差異。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：基於 Radix Switch（shadcn 包裝）+ 橋接 DS token([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/switch.tsx#L5))。

---

## 何時用

一個功能或設定的開 / 關,切了立刻生效、旁邊沒有送出流程:Bluetooth、Dark mode、Push 通知、自動儲存、管理列表上的 is_public。

## 何時不用

拿不準照 `../Checkbox/checkbox.spec.md`「該用哪一個」(唯一住所;與 Checkbox 怎麼分 → 同檔「與 Switch 的分界」)。常見的:

| 場景 | 改用 | 原因 |
|------|------|------|
| 隨送出才生效的是 / 否欄位、同意條款 / 隱私政策 | `Checkbox` | 送出前可反悔;條款是勾選送出才成立的書面行為 |
| 一組裡挑幾個、合起來是一個值(一列各管一件事的設定列不算,見「設定列 vs 水平 Field」)【AI 推導】 | `Checkbox` stack | Switch 是單一布林 |
| 三態或更多(enum) | `RadioGroup` / `SegmentedControl` | Switch 只有 on / off |
| 有進度的動作(「正在開啟中」) | `Button` with loading state | Switch 是瞬時切換,不承載進度 |
| 選單裡(DropdownMenu) | 單獨一個即時生效的設定 → `<DropdownMenuCheckboxItem indicator="switch">`;一組裡挑幾個 → 勾選 | 整列才是互動單位,不把 `<Switch>` 放進選單項;判準住 `../Checkbox/checkbox.spec.md`「選單裡」 |
| 表格格子裡(DataTable 布林欄) | 消費端用 `meta.control` 選,預設勾選 | 判準住同檔「表格格子裡」 |

---

## 結構

```
Track（pill 形，rounded-full）
  └─ Thumb（白色圓 + 2px border + check icon when ON）
```

- Track 寬 = 2 × 高(pill 比例);Thumb 直徑 = track 高度;ON 時 thumb 右滑 `translateX(trackHeight)`。
- **thumb 外圈恆等於 track —— 用幾何保證,不用「調成同色」保證(2026-09-11 root-layer 改寫)**:
  - thumb 那圈 2px 讓白圓與 track 之間有邊界感,視覺上它就是 track 本身。做法 = `bg-clip-padding`(白底停在 padding box)+ `border-transparent`(那 2px 直接透出 track),任何主題、滑過階、底色下都相同。
  - 不要把 border-color 調成跟 track 一樣:滑過升階漏改邊框、深色模式半透明邊框疊到白底,都會讓那圈現形或消失(兩次實測經過與 user 回報原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「Switch「thumb 外圈恆等於 track」:兩次破法的實測經過」)。
  - **機械閘**:`scripts/gates/browser/switch-thumb-ring-invariant.mjs` 量真實像素 —— thumb 外圈的顏色 = 同列 track 裸露處的顏色,並量「尺寸」表的「白色圓 sm/md = 16 / lg = 20」(computed style 看不出這類錯,所以量像素);`scripts/gates/browser/hover-color-pair-invariant.mjs` 全 DS 掃「靜止時同色的 (父底色, 子邊框) 配對,hover 後必須仍同色」。

---

## 尺寸

| Size | Track | Thumb | 白色圓 | Check icon | 配對 field |
|------|-------|-------|-------|-----------|-----------|
| sm / md（預設）| 20 × 40 | 20 | 16 | 12 | field sm / md |
| lg | 24 × 48 | 24 | 20 | 16 | field lg |

sm 和 md 視覺相同。沒寫 `size` 時跟著 `<Field>`。規則 → `../SelectionControl/selection-item.spec.md`「三個元件共用」的「尺寸」。

### 為什麼不完全對齊 `--field-height-*`

- **現況**:track 高 20 / 20 / 24,欄位是 28 / 32 / 36;track 寬固定 2 × 高,thumb 直徑 = track 高。
- **Rationale**:Switch 是**實體開關類比**,是嵌在一列裡的小控件,不是裝內容的容器;放大到欄位高會破壞 2:1 的膠囊比例,看起來像一般按鈕,削弱可滑動的凹槽感。列高由 `<Field>` 的 `flex items-center` 或設定列的上下內距對到欄位高。

---

## 視覺狀態

| 狀態 | Track | Thumb | Check icon |
|------|-------|-------|-----------|
| OFF | `bg-border`（neutral-5） | 白色圓 + 2px 透出 track 的外圈 | 無 |
| OFF · hover | `bg-border-hover`（neutral-6） | 同上（外圈跟著 track 走,**幾何上必然**） | 無 |
| ON | `bg-primary` | 白色圓 + 2px 透出 track 的外圈 | primary check |
| ON · hover | `bg-primary-hover` | 同上 | primary check |
| Disabled | 套 `opacity-disabled`（整體透明度降級）;**hover 不升階** | 同 ON/OFF | 同 ON/OFF |
| Readonly(單獨用) | 同該狀態靜止值;**hover 不升階** | 同 ON/OFF | 同 ON/OFF |
| Readonly(Field 內) | 不畫開關,改畫唯讀灰框 + 勾 / 叉 icon【AI 推導,BL-269】(`role="switch"` + `aria-checked` + `aria-readonly`,可聚焦) | — | — |

白色圓 = `bg-on-emphasis`(白,深淺主題不反轉),不用 `bg-surface`:它在深色是半透明,會露出底下的軌道(`../../tokens/color/color.spec.md`「`--on-emphasis` / `--on-emphasis-dark` 配對」)。

### Disabled 用 `opacity`

**不用灰階 swap**,跟 Checkbox / Button / Slider 不同:開與關主要靠軌道顏色分辨(`bg-primary` vs `bg-border`),thumb 位置與勾只是輔助;換成灰階,停用的開跟關就難以一眼分辨。

判準與其他元件屬哪一派:`../../tokens/color/color.spec.md`「兩種 disabled 策略:何時用哪個」。

### Readonly vs Disabled(standalone;Field 內 readonly = 灰框 + 勾/叉 icon,見上方狀態表)

| | Readonly(standalone) | Disabled |
|---|---|---|
| 視覺 | 正常顏色（可讀） | 降透明度（弱化） |
| 互動 | 不可切換（pointer-events-none + click guard） | 不可切換（cursor-not-allowed） |
| aria | `aria-readonly` | `disabled` |
| Tab 焦點 | 不在 tab order | 不在 tab order |
| 用途 | settings list 鎖定呈現 | 外部條件造成不可操作 |

為什麼兩種唯讀長得不一樣 → `../SelectionControl/selection-item.spec.md`「唯讀」。DataTable 格子不編輯時是 `mode="view"`(勾 / 叉),不是本表的唯讀。

### `mode` prop(Field mode,正交於 size)

`mode?: 'edit' | 'view' | 'readonly' | 'disabled'`(沒寫時跟著 Field,都沒有就是 `'edit'`)。四種的共同規則與勾 / 叉圖示住 `../Field/field-controls.spec.md`「Mode」;Switch 的樣子:
- `edit`:可切換。
- `view`:只畫勾 / 叉,不可互動;它是什麼由旁邊的欄頭或標籤說明。
- `readonly`:照上方狀態表兩列。
- `disabled`:與 `disabled` 參數等效。

### Controlled / Uncontrolled dual-mode

`checked` 由使用端控制;只傳 `defaultChecked` 時由 Switch 自己記(`useControllable`)。切換之後改成 `mode="view"` 或 Field 唯讀,仍顯示當前值,不退回初始值。表單 `reset()` 會把自己記的那種回復成 `defaultChecked`,不改使用端控制的值。

---

## label / description 整合

`label` / `description` 會畫成一整列設定列:標題與說明在左、說明在標題下 2px、開關在列尾對齊標題第一行;整列可點,讀屏名稱只念標題;單行列高 = 欄位高(上下內距同 `../SelectionControl/selection-item.spec.md`「Padding 公式」)。這一列撐滿父層寬,放進 `items-start` 的 flex 欄時要讓它撐開,否則開關會貼在字旁。

```tsx
<Switch label="啟用通知" description="收到新訊息時提醒" />
```

放進 `<Field>` 時這兩個參數不顯示,由 FieldLabel / FieldDescription 接管(`../SelectionControl/selection-item.spec.md`「標籤」)。

### 設定列 vs 水平 Field(2026-04-20;2026-10-21 S1 甲改)

- **設定列**(一列一個開關,有沒有說明都一樣):用自帶標題的 `<Switch label description>`,標題靠左、開關在列尾,列與列對齊、好掃描。列與列之間照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「跨範疇 + parallel」= `loose`(每列各管一件事)。
- **`<Field orientation="horizontal">` 裡**:跟其他控件同起點,**不自動靠右,不需要 consumer 傳 className**;同一張表單混著 Input / Select 等控件時就是這一種(例:`field.anatomy.stories.tsx`「方向與控制元件對照」水平排列那一段的「訂閱電子報」)【AI 推導,BL-269】。同一畫面有好幾個水平 Field → 搭配 `FieldGroup labelWidth={...}`,否則標籤長短不一、開關左緣參差(`../Field/field-group.spec.md`「FieldGroup `labelWidth` cascade」)。
- **閱讀情境**(同一組裡有就地編輯,例:詳情面板):標籤在左時開關往右內縮到同一欄就地編輯框內的字線(`--field-bleed`),跟看得見的值在同一條線;標籤在上時不動。範圍與理由住 `../Field/field.spec.md`「閱讀情境」(唯一住所);Switch 只負責在 Field 裡掛「沒有框的值」記號(`fieldFramelessValueProps`)。

### 對齊情境:Settings list vs Form edit(2026-04-20)

上面三種怎麼選,從上往下問:

1. 同一組裡有就地編輯的欄位(例:自動存檔的任務詳情面板)?→ 放 `<Field>` 裡、照「閱讀情境」對齊,不放列尾。
2. 這個頁面有送出鈕?→ 這是表單,先確認是不是該用 Checkbox(即時生效的開關跟送出流程本來就衝突);仍要用 Switch 時,跟同表單其他控件同起點。
3. 都沒有(一列一個偏好、即時生效)→ 設定列 `<Switch label description>`,開關在列尾。

---

## 邊界案例

- **停用、唯讀的滑鼠與鍵盤** → `../SelectionControl/selection-item.spec.md`「停用」「唯讀」。
- **Label 過長**：自動換行（label 容器 `flex-1 min-w-0`）;開關對標題第一行、不被擠壓(`line-slot shrink-0`)。
- **沒有 loading、沒有 indeterminate 三態** → 改用什麼見「何時不用」。

---

## 禁止事項

- ❌ 同意條款、隨送出才生效的欄位、三態、顯示「正在處理中」用 Switch(「何時不用」)
- ❌ 停用狀態用灰階 swap(「Disabled 用 `opacity`」)
- ❌ 改 track 顏色承載額外語意(例:error 時改紅)—— 錯誤訊息放外部 help text

---

## 為何無 ColorMatrix

Switch 只有一套色彩(ON / OFF / 停用),全部在 `StateBehavior` story;另做 ColorMatrix 就是複製一份。設計規格頁 = `Overview` + `Inspector` + `SizeMatrix` + `StateBehavior` + `Accessibility`;自帶標題與說明的樣子看展示「搭配標籤」。

---

## 相關

- `../Checkbox/checkbox.spec.md` — **該用哪一個、與 Switch 的分界的唯一住所**
- `../SelectionControl/selection-item.spec.md` — 勾選框 / 單選 / 開關共用的尺寸、標籤、停用、唯讀、錯誤
- `../../tokens/color/color.spec.md` — 兩種 disabled 策略（為什麼 Switch 用 opacity 而 Slider 用灰階）
- `../Field/field.spec.md` — Switch 作為 Field control 的整合（label/description 由 Field 接管）
- `../Field/field-controls.spec.md` — Field Control 共用規則
- `../Button/button.spec.md` — `pressed` 狀態的 toggle button（非單純布林，有 label/icon 的情況改用 pressed Button）

## A11y 預設

**ARIA / Pattern**:繼承 Radix `switch` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/switch#accessibility)。

**Field 內**:`aria-describedby`、`aria-invalid`、`aria-errormessage`、`aria-required` 自動接,唯讀灰框同樣接;`view` 的名稱 = 欄位標籤 + 是 / 否(同 `../Checkbox/checkbox.spec.md`「A11y 預設」)。

**Keyboard 行為**:

- Tab — focus
- Space / Enter — toggle on/off

**Focus**:Switch 是原生按鈕,本身就能被 Tab 聚焦;焦點框 = `styles/base.css` 全域 `:focus-visible` 外描邊(往外;`switch.tsx` 不寫任何焦點 class;`ds-canonical/references/focus-canonical.md`「框怎麼畫」)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `checkbox.spec.md`
- `combobox.spec.md`
- `element-anatomy.spec.md`
- `radio-group.spec.md`
- `select.spec.md`
- `selection-item.spec.md`
