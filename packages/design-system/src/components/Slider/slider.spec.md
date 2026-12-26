---
component: Slider
family: self-contained
variants: {}
sizes:
  sm:
    px: 28
    when: "Toolbar / inline 編輯;對齊 field-height-sm(md density)"
    world-class: []
  md:
    px: 32
    when: "預設 — Form + 設定面板 + DataTable cell inline edit;對齊 field-height-md(md density)"
    world-class: ["Material Slider default", "Ant Slider"]
  lg:
    px: 36
    when: "Marketing hero 互動;對齊 field-height-lg(md density);不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)"
    world-class: []
traits:
  - hasSizes
  - hasInteractiveStates
  - isMatrixHeavy
benchmark:
  - Radix Slider primitive: github.com/radix-ui/primitives/tree/main/packages/react/slider
  - Ant Design Slider: github.com/ant-design/ant-design/tree/master/components/slider
  - MUI Slider: github.com/mui/material-ui/tree/master/packages/mui-material/src/Slider
---

# Slider 設計原則

**數值範圍選取器**——基於 Radix Slider primitive,橋接設計系統 token。

> 命名沿用 [shadcn](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/slider.tsx#L62) 與 [Material Web](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/slider/slider.ts#L37-L38) 的 `Slider`。

---

## 定位

使用者沿著一條軌道拖曳 thumb 選擇一個數值(single)或一段範圍(range)。適合**連續或密集離散的數值選取**,當使用者在意「相對位置」勝過「精確數字」時使用。

**Layout Family**:非上述 family — self-contained primitive(track + thumb + range,非 row / pill / field 結構)。高度對齊 Field family 僅為視覺整齊(`size` prop 映射 `h-field-*`),並非消費 Field layout 的 slot 結構。

---

## 何時用

- **「感受性」連續值**:亮度 / 音量 / 縮放 / 透明度
- **範圍選取**:價格區間、分數區間
- **使用者在意「相對位置」勝過「精確數字」**:粗略調整 > 精確輸入
- **搭配顯示值**:旁邊放同步的 NumberInput 或數值文字讓使用者掌握精確數字
- **按鈕打開的面板裡放滑桿**(例:調欄寬):「重設」跟著面板走 —— 面板有「套用」時只改草稿、按下套用才生效,沒有「套用」時當場生效【AI 推導】。要不要放「套用」、「重設」放哪 → `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 離散且少量選項(3–5 個) | `SegmentedControl` / `RadioGroup` | Slider 為連續值設計,離散少量用分段控件視覺更清楚 |
| 精確數字輸入 | `NumberInput` | Slider 難以拖到精確值,打字更快 |
| 一件事的是 / 否（篩選條件也是）| 照 `../Checkbox/checkbox.spec.md`「該用哪一個」 | 布林不是數值 |
| 「多少」而非「哪裡」(計數) | `NumberInput`(無 ±step;要加減鈕見 `number-input.spec.md`「禁止事項」的 `endSlot` 作法) | Slider 傳達 position,不是 quantity |

---

## 尺寸

### 一種視覺,多種容器尺寸

**track / thumb 是單一視覺規格**(track 4px、thumb 16px、邊框 2px,皆不隨 `size` 變):thumb 是位置指示器，必須夠大才容易捕捉；等比縮小會直接降低命中率。因此 `size` 只調整容器與 Field 的對齊高度，thumb / track 保留同一操作量體。

`size?: 'sm' | 'md' | 'lg'`(預設 `md`)**只控 root 容器外高 `h-field-*`**,內部垂直置中:放進 `Field` 與 Input / Select / NumberInput 並排時對齊同一級 field-height,滑桿自己在任何地方都長得一樣。

---

## 視覺規格(單一組,不隨 size 變)

| 元素 | 值 | Token |
|---|---|---|
| **Track** 厚度 | 4px | — |
| **Track** 底色 rest | `bg-secondary` | `--secondary`(neutral-3,跟 Tag neutral / Badge low 同級「微淡可辨」)|
| **Track** 底色 disabled | `bg-disabled` | `--bg-disabled`(neutral-2,元件停用狀態色;理由見下方「為什麼 Track 底色維持「灰色凹槽」身分」段)|
| **Range** 填滿色 rest | `bg-primary` | `--primary` |
| **Range** 填滿色 disabled | `bg-border`(neutral-5)| `--border` |
| **Thumb** 直徑 | 16px | — |
| **Thumb** 底色 rest | `bg-on-emphasis`(白,深淺主題不反轉;同 Switch thumb) | `--on-emphasis` |
| **Thumb** 底色 disabled | `bg-canvas`(不透明頁面背景色,沉回背景) | `--canvas` |
| **Thumb** 邊框 rest | 2px,色 = Range rest 同 token | `--primary` |
| **Thumb** 邊框 disabled | `border-border`(= Range disabled 同色)| `--border` |
| **Thumb** hover | border 升 hover 階(light mode 淺一階 lift,= Button primary hover 邏輯)+ 陰影 `--elevation-100` | `--primary-hover` |
| **Thumb** active(按壓拖曳) | border 深一階 `primary-active`(= Button active 邏輯)+ 陰影 `--elevation-200` | `--primary-active` |
| **Thumb** focus | 全域外描邊(`styles/base.css` `:focus-visible`,往外 2px;元件不寫 `outline-none`、不寫 `focus-visible:border-*`);**只在鍵盤聚焦時畫**,指標按軌道 / 把手時不畫(把手掛 `lib/pointer-focus-guard.ts` 的 `pointerFocusGuard`;`ds-canonical/references/focus-canonical.md` 第三個差異;閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs`)| `--ring` |
| **Disabled cursor** | `cursor-not-allowed` + hover 陰影關閉 | — |

整塊藏起來(分頁、收合區塊)再切回來:切回來的第一格把手就在該在的位置。

### 為什麼 thumb 是**白底 + 邊框**,不是**實心 primary**

實心 primary thumb 會讓 thumb fill 與 range fill 使用同一 token → 失去位置辨識語意(特別是 range mode 兩個 thumb 與 primary range 共存時)。白底 + 邊框讓 thumb 與 range 視覺可區分——thumb 作為位置指示器,必須能從 range 中辨別。

### 為什麼 Track 底色維持「灰色凹槽」身分,不跟 enabled state 變動

Track 是「可滑動範圍」的凹槽底線,語意不因 enabled / disabled 改變:rest `bg-secondary`(neutral-3)、停用退一階 `bg-disabled`(neutral-2),都在最淡的底色層級。停用底用 `--bg-disabled` 不用 `--muted`:它是元件的停用狀態色,`--muted` 是靜態非互動 surface 的 token(`../../tokens/color/color.spec.md`「Static Subtle Background」)。**若覺得 track 在 white canvas 上太淡**,那是 token 的系統級議題,不在 Slider 裡用 primitive 繞過。

### Range 色 ↔ Thumb border 色的綁定規則

Range 填滿色和 Thumb border 色在**靜止與停用**時是同一個 token:

| State | Range bg | Thumb border | 共享 token |
|---|---|---|---|
| Rest | `bg-primary` | `border-primary` | `--primary` |
| Disabled | `bg-border` | `border-border` | `--border` |

**為什麼綁在一起**:thumb 是 range 的端點標記、border 是 range 的視覺延續(呈現見設計規格 `StateBehavior`)。**強制規則**:改其中一個的靜止或停用色,必同步另一個。hover 與按壓拖曳只換 Thumb border,Range 不動(見下一段)。

### 為什麼 hover / active 用陰影不用色變

把手是「當前位置指示器」,底色一動會被讀成另一個狀態,所以 thumb 底色與 range 填色都不變。只有 thumb border 有同色相變化:hover 升 hover 階(淺一階 lift)、按壓拖曳深至 `primary-active`;鍵盤聚焦不換邊框色,畫外描邊。深度與拖曳回饋交給陰影(`elevation.spec.md` 的 `--elevation-100` / `--elevation-200`)。

---

## API

```tsx
<Slider
  value={number[]}                 // controlled
  defaultValue={number[]}          // uncontrolled
  onValueChange={(value) => void}
  onValueCommit={(value) => void}  // 互動結束觸發:滑鼠放開,或鍵盤 Arrow/Page/Home/End 每次有效變更
  min={number}                     // 預設 0
  max={number}                     // 預設 100
  step={number}                    // 預設 1
  size="sm" | "md" | "lg"          // 預設 md(只影響容器外高)
  disabled={boolean}
  minStepsBetweenThumbs={number}   // range mode 時兩個 thumb 的最小距離
/>
```

- **不支援 vertical**:`orientation` 已自型別排除(`slider.tsx` `Omit<..., 'orientation'>`);DS 尚無垂直變體,未來真有需求再擴充。
- **`value` / `defaultValue` 必為非空陣列**(`[single]` 或 `[min, max]` range):傳空陣列 `[]` 時 `slider.tsx` 正規化為 `[min]`(`min` 未傳時為 `0`),保證至少一個可操作的 thumb。兩個都不傳時走 Radix 預設單 thumb。

### Range mode(雙 thumb)

底層 Slider 支援多 thumb——只要 `value` / `defaultValue` 傳長度 > 1 的 array,就自動渲染對應數量的 thumb,range(填滿段)落在最小和最大 thumb 之間。

```tsx
// 單值
<Slider defaultValue={[50]} />

// 範圍
<Slider defaultValue={[20, 80]} />
```

### 跟 Field 整合

```tsx
<Field size="sm">
  <FieldLabel>音量</FieldLabel>
  <Slider defaultValue={[60]} />
  <FieldDescription>拖曳調整音量大小</FieldDescription>
</Field>
```

在 Field 裡不寫 `size` 就跟著 Field 的 size 走(同 Switch / Checkbox;解析序見 `../Field/field-controls.spec.md`「Field context cascade — SSOT」size 列),外高與同一 Field 的 Input / Select / NumberInput 對齊同一級 field-height;明寫 `size` 以 prop 為準。

---

## States

各狀態的顏色與陰影見「視覺規格」表,這裡只寫什麼時候進入:

| State | 觸發 |
|---|---|
| Hover(thumb) | 滑鼠 hover 在 thumb 上 |
| Active(拖曳中) | 按住拖曳 |
| Focus | 鍵盤 Tab 聚焦;與 hover 的陰影 / 邊框階變是兩個獨立通道,可以同時存在 |
| Disabled | `disabled` prop 或 Field context disabled |

**Focus 為什麼不用邊框換階**:把手平常就是藍邊,聚焦若只換成 `primary-hover`,兩色對比僅 1.46:1(淺)/ 1.33:1(深)、而且與 hover 同色,鍵盤使用者分不出「我在這裡」與「滑鼠經過」;所以讓全域外描邊畫上去。

**Mode / readonly / dark mode / density** 照 `../Field/field-controls.spec.md`;Slider 自己的唯讀與純顯示見下方「Readonly 與 View」。

### Disabled 視覺階層(三階,不是四階)

`track(bg-disabled, n-2)< range = thumb border(border, n-5)< text(n-7+)`——Range 與 Thumb border 刻意同 token 不拆階(見綁定規則);text 永遠最上層。

### 為什麼 range disabled 用 `--border` 不用 `--fg-disabled`

`--fg-disabled` 是停用文字的顏色,不拿來當 bg(`tokens/color/color.spec.md`「fg token 不可當 bg 用」);`--border`(neutral-5)屬於視覺分隔家族,而且能同時當 Thumb 的邊框色(綁定規則的前提)。

---

## Disabled 策略

**Slider 用灰階不用 opacity**(判準與各元件屬哪一派的唯一住處:`../../tokens/color/color.spec.md`「兩種 disabled 策略:何時用哪個」)。停用的滑桿要傳達的兩件事——thumb 位置、range 長度——**完全不依賴顏色**,換成灰階後一模一樣。

### 為什麼不直接套 opacity

Opacity 會讓 track、range、thumb 與邊框一起沉沒。灰階 swap 之後再疊 opacity 也不行:兩次降級,整個 slider 褪色過度。

### 常見錯誤(避免)

- **不要把 thumb 的 disabled bg 改成 `bg-muted` 或 `bg-disabled`**:兩者都等於 neutral-2,就是 track 停用底的顏色,thumb 會融進 track、只剩邊框。用 **`bg-canvas`**。
- **不要把 thumb 的 rest bg 改成 `bg-surface`**:`--surface` 在深色是 8% 白半透明,thumb 會破洞、露出底下的 track。用 `bg-on-emphasis`。

### 無 Error state

Slider 沒有獨立的 error 視覺——拖曳選值本身不太會「無效」。業務邏輯要限制範圍時,用 `min` / `max` 直接限制使用者能拖到的範圍,不要讓他拖到再報錯。在 `<Field>` 裡仍有錯誤時,由 FieldError 顯示文字、`aria-invalid` 接在 thumb 上,軌道與把手不變紅。

### 無 Loading state(N/A)

Slider 是**同步輸入 primitive**,沒有「載入中的值」。資料尚未就緒(例如初始範圍要等 API 回)時,載入畫面由父層或 `Field` 擁有,值到位後才渲染 Slider;不在 thumb / track 疊加載入視覺。

### Readonly 與 View(僅 Field cascade,無獨立 prop)

Slider 沒有獨立的 `readOnly` prop;放進 `<Field mode="readonly">` 或 `<Field mode="view">` 時**不畫軌道與把手,只顯示數值**,區間寫「20 – 60」。兩者的值一樣,差別只有唯讀那圈灰底框(跟 RadioGroup、Checkbox 同一條;規則住 `../Field/field-controls.spec.md`「Mode」),唯讀按 Tab 停得到。數值照 `value` 原樣,單位寫在欄位標籤(「完成度(%)」)。給了 `name` 的滑桿照舊隨原生表單送出目前的值(區間是 `name[]` 兩筆);自己寫 `disabled` 的不送。

來源:user 2026-12-22「02-003研究一下純顯示是否直接跟唯讀一樣的顯示值的方式即可,不延伸其他問題包括對齊問題似乎就可以一致？可能更ssot?然後滑桿按照類似邏輯應該也是顯示值即可？」;唯讀加灰框是照家族既有規則推得【AI 推導】。

---

## 鍵盤操作(Radix 原生,免手工)

- **Left / Right Arrow**:- / + `step`
- **Up / Down Arrow**:+ / - `step`
- **PageUp / PageDown**:± `step × 10`(Radix 預設)
- **Home / End**:把**正在操作的那一顆**(焦點所在的把手)移到 `min` / `max`。範圍滑桿越過另一顆時,兩個值照大小重排,焦點跟著剛移動的那一顆:20–60 焦點在右邊按 Home → 0–20,焦點在 0;焦點在左邊按 End → 60–100,焦點在 100
- **Tab**:在多個 thumb 間切換焦點(range mode);停用時 thumb 不佔 Tab 停留點

---

## 常見誤解

- 「兩個選項可以用 Range mode」——錯。Range 是連續值區間(value = [start, end]);兩個選項挑一個、一件事的是 / 否照 `../Checkbox/checkbox.spec.md`「該用哪一個」

---

## Do / Don't

- ✅ 在 `<Field>` 裡把 `size` 寫在 Field 上,Slider 跟著走
- ❌ 不硬寫 thumb / track 尺寸(見「一種視覺,多種容器尺寸」)
- ❌ 不用實心 primary thumb(見「為什麼 thumb 是**白底 + 邊框**,不是**實心 primary**」)
- ❌ hover 不換 thumb 底色(見「為什麼 hover / active 用陰影不用色變」)
- ❌ 不給 Slider 加 error 紅色(見「無 Error state」)

---

## 為何無 Inspector

只有軌道和把手,切得出的樣子都已並排在別頁:單值與區間在 `Overview`,三種高度在 `SizeMatrix`,停用的顏色在 `ColorMatrix`,步階在 `Accessibility`。對應 anatomy story:`Overview` + `ColorMatrix` + `SizeMatrix` + `StateBehavior` + `Accessibility`。

---

## 相關

- `../NumberInput/number-input.spec.md` — 精確數字輸入的對應元件
- `../SegmentedControl/segmented-control.spec.md` — 離散少量選項的對應元件
- `../../tokens/uiSize/uiSize.spec.md` — `field-height-*` token family
- `../../tokens/elevation/elevation.spec.md` — Elevation hover / active 語意
- `../../tokens/color/color.spec.md` — Primary / bg-disabled / fg-disabled token
- `../Field/field.spec.md` — Field 容器整合規則
- Radix Slider primitive API — `@radix-ui/react-slider`
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/slider.md`

## A11y 預設

**ARIA / Pattern**:繼承 Radix `slider` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/slider#accessibility)。

**Accessible name(命名,強制)**:`role="slider"` 的 thumb **必須有 accessible name**,否則螢幕閱讀器只讀出數值、不知這是「什麼」的值。單 thumb **不會自動產生名稱**,2 顆以上每顆各有自己的泛稱(下面第 3 層)。命名三層(`slider.tsx` 已實作,由高到低優先):

1. **consumer `aria-label`**:standalone(不在 Field 內)的 Slider **必傳** `aria-label`(例:`<Slider aria-label="音量" />`);多 thumb 時自動展開為 `{label} (1)` / `{label} (2)` 區分各 thumb。
2. **Field 自動接線**:包在 `<Field>` 內且未傳 `aria-label` 時,thumb 自動 `aria-labelledby` 接 `FieldLabel`(元件讀 `fieldCtx.labelId`),2 顆以上再接上每顆自己的泛稱,念成「價格區間 最小」「價格區間 最大」——此情境不需另傳 `aria-label`。
3. **泛稱**:兩者皆無時,2 顆 =「最小」「最大」、3 顆以上 =「第 N 個值，共 M 個」(= Radix 內建的 Minimum / Maximum / Value N of M,換語言經 I18nProvider `slider.minimum` / `slider.maximum` / `slider.thumb`);單 thumb 則**無名稱**(= 需靠上面兩層補)。

**說明與錯誤**:在 `<Field>` 內,`aria-describedby`、`aria-invalid`、`aria-errormessage` 自動接在 thumb 上(`../Field/field.spec.md`「驗證與 aria 屬性」);必填不接 —— `slider` 角色不支援 `aria-required`。

閘:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)。

**Focus**:Radix primitive 自管 focus / restoration;thumb 鍵盤聚焦的外描邊見「視覺規格」表與「States」的「Focus 為什麼不用邊框換階」。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `elevation.spec.md`
- `number-input.spec.md`
- `rating.spec.md`
