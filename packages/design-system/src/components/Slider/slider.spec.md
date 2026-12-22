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

> 命名:`Slider`(沿用 Radix / shadcn / Material 慣例:shadcn [slider.tsx#L5](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/slider.tsx#L5)、[#L62](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/slider.tsx#L62);Material Web [slider.ts#L37-L38](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/slider/slider.ts#L37-L38))。

---

## 定位

使用者沿著一條軌道拖曳 thumb 選擇一個數值(single)或一段範圍(range)。適合**連續或密集離散的數值選取**,當使用者在意「相對位置」勝過「精確數字」時使用。

**Layout Family**:非上述 family — self-contained primitive(track + thumb + range,非 row / pill / field 結構)。高度對齊 Field family 僅為視覺整齊(`size` prop 映射 `h-field-*`),並非消費 Field layout 的 slot 結構。

---

## 何時用

- **「感受性」連續值**:亮度 / 音量 / 縮放 / 透明度
- **範圍選取**:價格區間、日期區間、分數區間
- **使用者在意「相對位置」勝過「精確數字」**:粗略調整 > 精確輸入
- **搭配顯示值**:thumb 旁標籤或同步 NumberInput 讓使用者掌握精確數字

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 離散且少量選項(3–5 個) | `SegmentedControl` / `RadioGroup` | Slider 為連續值設計,離散少量用分段控件視覺更清楚 |
| 精確數字輸入 | `NumberInput` | Slider 難以拖到精確值,打字更快 |
| 布林切換 | `Switch` | 布林不是數值 |
| 「多少」而非「哪裡」(計數) | `NumberInput`(無 ±step;要加減鈕見 `number-input.spec.md`「禁止事項」的 `endSlot` 作法) | Slider 傳達 position,不是 quantity |
| 純篩選布林 | `Checkbox` | 非數值型篩選 |

---

## 尺寸

### 一種視覺,多種容器尺寸

**track / thumb 是單一視覺規格**(track 4px、thumb 16px、邊框 2px,皆不隨 `size` 變):thumb 是位置指示器，必須夠大才容易捕捉；等比縮小會直接降低命中率。因此 `size` 只調整容器與 Field 的對齊高度，thumb / track 保留同一操作量體。

`size?: 'sm' | 'md' | 'lg'`(預設 `md`)**只控 root 容器外高 `h-field-*`**,內部視覺 `flex items-center` 垂直置中——Slider 丟進 `Field` 與 Input / Select / NumberInput 並排時對齊 field-height tier(否則一排 sm field 混一個 md 高 slider,rhythm 會崩),同時保持「一種尺寸,任何 context 長得都一樣」;API 與其他 field 元件一致(都有 `size`),消費者不需特別記「Slider 沒有 size」。focus 走全域外描邊(元件不寫 `outline-none`;理由見「States」表下方「Focus 為什麼不用邊框換階」)。

---

## 視覺規格(單一組,不隨 size 變)

| 元素 | 值 | Token |
|---|---|---|
| **Track** 厚度 | 4px | — |
| **Track** 底色 rest | `bg-secondary` | `--secondary`(neutral-3,跟 Tag neutral / Badge low 同級「微淡可辨」)|
| **Track** 底色 disabled | `bg-disabled` | `--bg-disabled`(neutral-2,元件停用狀態色;2026-09-25 由 `bg-muted` 改,理由見下方「為什麼 Track 底色維持灰色凹槽身分」段)|
| **Range** 填滿色 rest | `bg-primary` | `--primary` |
| **Range** 填滿色 disabled | `bg-border`(neutral-5)| `--border` |
| **Thumb** 直徑 | 16px | — |
| **Thumb** 底色 rest | `bg-on-emphasis`(白,深淺主題不反轉;對齊 Switch thumb / Radix Themes / iOS) | `--on-emphasis` |
| **Thumb** 底色 disabled | `bg-canvas`(不透明頁面背景色,沉回背景;= Radix disabled thumb gray-1 同款) | `--canvas` |
| **Thumb** 邊框 rest | 2px,色 = Range rest 同 token | `--primary` |
| **Thumb** 邊框 disabled | `border-border`(= Range disabled 同色)| `--border` |
| **Thumb** hover | border 升 hover 階(light mode 淺一階 lift,= Button primary hover 邏輯)+ 陰影 `--elevation-100` | `--primary-hover` |
| **Thumb** active(按壓拖曳) | border 深一階 `primary-active`(= Button active 邏輯)+ 陰影 `--elevation-200` | `--primary-active` |
| **Thumb** focus | 全域外描邊(`styles/base.css` `:focus-visible`,往外 2px;元件不寫 `outline-none`、不寫 `focus-visible:border-*`);**只在鍵盤聚焦時畫** —— 指標按軌道 / 把手時 Radix 自己 focus() 把手,把手掛 `lib/pointer-focus-guard.ts` 的 `pointerFocusGuard`,按著指標時落下的焦點不畫框(2026-12-01,BL-106;`ds-canonical/references/focus-canonical.md` 第三個差異;閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs`)| `--ring` |
| **Disabled cursor** | `cursor-not-allowed` + hover 陰影關閉 | — |

### 為什麼 thumb 是**白底 + 邊框**,不是**實心 primary**

實心 primary thumb 會讓 thumb fill 與 range fill 使用同一 token → 失去位置辨識語意(特別是 range mode 兩個 thumb 與 primary range 共存時)。白底 + 邊框讓 thumb 與 range 視覺可區分——thumb 作為位置指示器,必須能從 range 中辨別。

### 為什麼 Track 底色維持「灰色凹槽」身分,不跟 enabled state 變動

Track 的視覺角色是「可滑動範圍的凹槽底線」,語意不因 enabled / disabled 改變——rest `bg-secondary`(neutral-3)、disabled 退一階 `bg-disabled`(neutral-2),都在最淡 subtle bg 層級、凹槽身分不變(disable 時 Range / Thumb border 同步降級 primary → border)。**停用底用 `--bg-disabled` 不用 `--muted`(2026-09-25,待辦總帳 C2 / R12 W3)**:這層底只在元件停用時出現,是元件的停用狀態色;owner 取 `../../tokens/color/color.spec.md`「Static Subtle Background」段的邊界句「component disabled bg 不走 muted」(`--muted` 是靜態非互動 surface 的 token,例如 Skeleton)。兩者同值 neutral-2,畫面零變化。semantic token 優先、不直接引 primitive;**若覺得 track 在 white canvas 上太淡**,那是 `--secondary` / `--bg-disabled` 的系統級議題,不是在 Slider 裡用 primitive 繞過的理由。

### Range 色 ↔ Thumb border 色的綁定規則

Range 填滿色和 Thumb border 色**永遠是同一個 token**:

| State | Range bg | Thumb border | 共享 token |
|---|---|---|---|
| Rest | `bg-primary` | `border-primary` | `--primary` |
| Disabled | `bg-border` | `border-border` | `--border` |

**為什麼綁在一起**:thumb 是 range 的端點標記、border 是 range 的視覺延續(物理滑桿 handle 屬於軌道的 mental model;呈現見 principles `ThumbBindingRule`)。**強制規則**:改 Range 任一 state 色必同步 Thumb border,不許漂移。

### 為什麼 hover / active 用陰影不用色變

Slider 不是 button——它是「當前位置指示器」,底色不該動(動了會暗示是另一個狀態);「不用色變」指 thumb 底色與 range 填色;thumb border 仍有同色相變化:hover / focus 升 hover 階(淺一階 lift)、按壓拖曳深至 `primary-active`(見視覺規格表;2026-07-06 兩處修正原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。陰影只提供深度與拖曳回饋，對齊 `elevation.spec.md` 的 `--elevation-100` / `--elevation-200`，不改寫數值 state 的色彩。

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
- **`value` / `defaultValue` 必為非空陣列**:至少一個元素(`[single]` 或 `[min, max]` range)。傳空陣列 `[]` 時 Radix 無對應值會隱藏 thumb,留下沒有可操作 thumb 的空軌道 → `slider.tsx` 正規化為 `[min]`(`min` 未傳時為 `0`),保證至少一個坐落在 `min` 的可操作 thumb。省略值(不傳 `value` / `defaultValue`)時走 Radix 預設單 thumb。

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

在 Field 裡不寫 `size` 就跟著 Field 的 size 走(`useResolvedFieldSize(size, 'md')`,同 Switch / Checkbox;解析序見 `../Field/field-controls.spec.md`「Field context cascade — SSOT」size 列),外高與同一 Field 的 Input / Select / NumberInput 對齊同一級 field-height;明寫 `size` 以 prop 為準。2026-12-10(BL-381 M-02)前 Slider 只看自己的 prop,放進 sm / lg 的 Field 仍是 md 高。

---

## States

| State | 視覺 | 觸發 |
|---|---|---|
| Rest | track `bg-secondary`,range `bg-primary`,thumb `bg-on-emphasis + border-primary` | 預設 |
| Hover(thumb) | thumb border 升 hover 階 `primary-hover` + 加 `--elevation-100` 陰影 | 滑鼠 hover 在 thumb 上 |
| Active(拖曳中) | border 深一階 `primary-active` + 加 `--elevation-200` 陰影 | 按住拖曳 |
| Focus | thumb 全域外描邊(往外 2px `--ring`);hover 的陰影/邊框階變是另一個獨立通道 | 鍵盤 Tab 聚焦 |
| Disabled | 灰階降級:range `bg-border`、thumb `border-border`(= range 同 token)、thumb bg 沉回 `bg-canvas`(不透明背景色)、`cursor-not-allowed`、hover 陰影關閉 | `disabled` prop 或 Field context disabled |

**Focus 為什麼不用邊框換階**:把手平常就是藍邊,聚焦若只換成 `primary-hover`,兩色對比僅 1.46:1(淺)/ 1.33:1(深)、而且與 hover 同色,鍵盤使用者分不出「我在這裡」與「滑鼠經過」;所以讓全域外描邊畫上去。2026-09-07 訂正原文(含同日修的 thumb `tabIndex=-1` 不能用鍵盤)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**Mode / readonly / dark mode / density** 詳見 `../Field/field-controls.spec.md`(Slider 作為 Field 家族整合時繼承其 canonical;semantic token 自動處理 dark mode,無需元件內特殊 handling)。

### Disabled 視覺階層(三階,不是四階)

`track(bg-disabled, n-2)< range = thumb border(border, n-5)< text(n-7+)`——Range 與 Thumb border 刻意同 token 不拆階(見綁定規則);thumb fill(rest 白 / disabled canvas)與 range fill 對比、位置由 range 長度段決定;text 永遠最上層。

### 為什麼 range disabled 用 `--border` 不用 `--fg-disabled`

`--fg-disabled` 是「disabled 文字前景」語意,拿來當 bg = fg token 混用當 bg 的 smell(偶然 work 只因 neutral-6 深度剛好)。`--border`(neutral-5)語意對(視覺分隔家族、非文字元素不借 fg)、可同時作 Thumb 的 border-color(綁定規則的前提)、與 fg-disabled 解耦。詳 `tokens/color/color.spec.md`「fg token 不可當 bg 用」節。

---

## Disabled 策略

**Slider 用灰階不用 opacity**。這是系統內重要的判準,反覆確認後的結論——系統有兩個 disabled 處理派別,Slider 屬於**灰階派**(跟 Button / Checkbox 同家族)。判準比「多色彩 vs 單色彩」更精準,是:

### 判準:**顏色是否是 semantic state 的主載體?**

| 元件 | 顏色的角色 | State 載體 | Disabled 策略 |
|---|---|---|---|
| **Switch** | `bg-primary` vs `bg-border` 是 on/off 的**最強視覺差異**(thumb 位移與 check icon 只是弱輔助線索,灰階低對比下難辨——見 switch.spec.md「Disabled 用 opacity」)| **顏色是 state 主載體** | **`opacity-disabled`** — 必須保留色彩身分,否則灰階後狀態區辨大幅下降 |
| **Checkbox** | 勾了有 checkmark,沒勾沒 checkmark——**形狀**決定 state,顏色只是美學 | **形狀(checkmark)** | **灰階 swap**(`bg-disabled`)— 灰色框裡的 checkmark 仍清楚可辨 |
| **Button** | Primary 色是互動色(外觀),不是 state | — | **灰階 swap** |
| **Slider** | Range 藍色是「已選長度」的美學視覺,**位置 + 長度是 state**,顏色只是裝飾 | **位置(thumb)+ 長度(range 佔比)** | **灰階 swap** — 灰色 range 跟灰色 thumb 的位置/長度仍然完全可辨 |

### 論證摘要

Disabled slider 要傳達的兩件事——thumb 位置、range 長度——**完全不依賴顏色**(灰階後 x 座標與填滿佔比一模一樣),失去藍色零資訊損失,故走灰階派(同 Checkbox:state 由形狀 / 位置承載、顏色是裝飾)。Switch 是唯一 opacity 特例:on/off 的主載體是顏色(thumb 位移 / check icon 只是弱輔助線索),灰階會讓兩態近乎無法區分——此 rationale 不適用 Slider。

### 為什麼不直接套 opacity

Opacity 會同時削弱 track、range、thumb 與邊框，讓元件所有層級一起沉沒；而本 DS 已有明確的 disabled semantic tokens。Slider 跟 Button / Checkbox / Input 使用灰階 swap，保留 thumb 位置與 range 長度的結構對比，也避免「灰階後再整體透明」的雙重降級。

### 常見錯誤(避免)

**不要把 thumb 的 disabled bg 改成 `bg-muted` 或 `bg-disabled`**——`--muted` 和 `--bg-disabled` 在這個系統都等於 `var(--color-neutral-2)`,同一個顏色,也就是 track 停用底的顏色。Thumb 用它會跟 track 完全融色,只剩 border 可見,失去 thumb 形狀辨識(真實踩過的 bug)。Disabled 用 **`bg-canvas`**(不透明頁面背景色,與 track 停用底不同值且隔 n-5 邊框,不融色)。2026-06-12 補:rest 態原為 `bg-surface`,但 `--surface` 深色 = 8% 白半透明 → thumb 在深色變破洞且 track 穿透,故改 `bg-on-emphasis`(固定白不反轉)。

**不要同時套 opacity + 灰階 swap**——兩個策略互斥,同時用會導致「灰階 swap 後再打 opacity 一層」,視覺雙重降級,整個 slider 褪色過度。選一條路走到底。

### 無 Error state

Slider 沒有獨立的 error 視覺——拖曳選值本身不太會「無效」。如果業務邏輯需要限制範圍,用 `min` / `max` 直接限制使用者能拖到的範圍,不要讓他拖到再報錯。

### 無 Loading state(N/A)

Slider 是**同步輸入 primitive**,thumb 上不加 spinner。值本身即為當前狀態,沒有「載入中的值」這種中間態。若資料尚未就緒(例如初始範圍要等 API 回),loading 由父層或 `Field` 擁有(在 Field 層顯示 skeleton / spinner),Slider 本身只在值到位後渲染——不在 thumb / track 疊加載入視覺。

### Readonly(僅 Field cascade,無獨立 prop)

Slider 無獨立 `readOnly` prop;但在 `<Field mode="readonly">` 內(2026-06-12 原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)= **鎖互動、保留正常視覺**(pointer-events-none + thumb tabIndex=-1 + aria-readonly on thumb;值仍可讀、不降色——readonly ≠ disabled)。理由:readonly 表單中 Slider 的值(thumb 位置 + range 長度)本身就是 value 呈現。若要在非表單情境顯示「歷史值」,用純文字或另一個 display 元件。

---

## 鍵盤操作(Radix 原生,免手工)

- **Left / Right Arrow**:- / + `step`
- **Up / Down Arrow**:+ / - `step`(vertical-inverted 時相反)
- **PageUp / PageDown**:± `step × 10`(Radix 預設)
- **Home / End**:跳到 `min` / `max`
- **Tab**:在多個 thumb 間切換焦點(range mode);停用時 thumb 不佔 Tab 停留點

無需額外實作,Radix Slider primitive 已經全部處理。

---

## 常見誤解

- 「Slider 可以當計數器」——錯。Slider 傳達 position(在哪裡),計數(多少)用 NumberInput(見「何時不用」)
- 「兩個選項可以用 Range mode」——錯。Range 是連續值區間(value = [start, end]),二元 / 布林選擇用 Switch / SegmentedControl
- 「Slider 的 focus 用邊框升 hover 階就夠、不加外描邊」——錯(2026-09-07 撤回的舊例外;理由見「States」表下方「Focus 為什麼不用邊框換階」)

---

## Do / Don't

✅ **Do**
- 用 Slider 選「連續」或「密集離散」的數值
- Range mode 用於範圍選取(價格、日期、分數)
- 搭配顯示值(thumb tooltip 或旁邊的 NumberInput 同步)讓使用者知道精確數字
- 用 Field 包裝時把 `size` 寫在 Field 上,Slider 跟著走(不必在 Slider 上重寫一次)

❌ **Don't**
- 用 Slider 選離散少量選項(用 SegmentedControl / RadioGroup)
- 用 Slider 表達「多/少」的 boolean(用 Switch)
- 硬寫 thumb / track 尺寸——單一視覺規格,跟 size 無關
- 用實心 primary thumb(thumb fill 與 range fill 使用同一 token → 失去位置辨識語意)
- thumb hover-fill 切換色(破壞「這是位置指示器」的 mental model,hover 應透過陰影表達而非色變)
- 給 Slider 加 error 紅色——用 min/max 限制輸入範圍,不讓錯誤發生

---

## Inspector 用途

Inspector 提供 `min` / `max` / `step` / `defaultValue` × `size` 即時調整(track / thumb 視覺固定,只有容器外高隨 size 變);色彩綁定 / 鍵盤等 side-by-side 對照題由各 matrix story 覆蓋。對應 anatomy story:`Overview` + `Inspector` + `ColorMatrix` + `SizeMatrix` + `StateBehavior` + 元件特有 `ColorBindingRule` + `KeyboardMatrix` + `Accessibility`。

---

## 相關

- `../NumberInput/number-input.spec.md` — 精確數字輸入的對應元件
- `../SegmentedControl/segmented-control.spec.md` — 離散少量選項的對應元件
- `../../tokens/uiSize/uiSize.spec.md` — `field-height-*` token family
- `../../tokens/elevation/elevation.spec.md` — Elevation hover / active 語意
- `../../tokens/color/color.spec.md` — Primary / bg-disabled / fg-disabled token
- `../Field/field.spec.md` — Field 容器整合規則
- Radix Slider primitive API — `@radix-ui/react-slider`

## A11y 預設

**ARIA / Pattern**:繼承 Radix `slider` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/slider#accessibility)。

**Accessible name(命名,強制)**:`role="slider"` 的 thumb **必須有 accessible name**,否則螢幕閱讀器只讀出數值、不知這是「什麼」的值。單 thumb **不會自動產生名稱**,2 顆以上每顆各有自己的泛稱(下面第 3 層)。命名三層(`slider.tsx` 已實作,由高到低優先):

1. **consumer `aria-label`**:standalone(不在 Field 內)的 Slider **必傳** `aria-label`(例:`<Slider aria-label="音量" />`);多 thumb 時自動展開為 `{label} (1)` / `{label} (2)` 區分各 thumb。
2. **Field 自動接線**:包在 `<Field>` 內且未傳 `aria-label` 時,thumb 自動 `aria-labelledby` 接 `FieldLabel`(元件讀 `fieldCtx.labelId`),2 顆以上再接上每顆自己的泛稱,念成「價格區間 最小」「價格區間 最大」——此情境不需另傳 `aria-label`。
3. **泛稱**:兩者皆無時,2 顆 =「最小」「最大」、3 顆以上 =「第 N 個值,共 M 個」(= Radix 內建的 Minimum / Maximum / Value N of M,換語言經 I18nProvider `slider.minimum` / `slider.maximum` / `slider.thumb`);單 thumb 則**無名稱**(= 需靠上面兩層補)。

**說明與錯誤**:在 `<Field>` 內,`aria-describedby`、`aria-invalid`、`aria-errormessage` 自動接在 thumb 上(`../Field/field.spec.md`「驗證與 aria 屬性」);必填不接 —— `slider` 角色不支援 `aria-required`。

閘:`scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)。

**Keyboard 行為**:完整鍵盤對照見上方「鍵盤操作(Radix 原生,免手工)」節,不重複列。

**Focus**:Radix primitive 自管 focus / restoration;thumb 鍵盤聚焦走全域外描邊(`styles/base.css` `:focus-visible`,往外 2px `--ring`),元件不寫 `outline-none`、不寫 `focus-visible:border-*`(理由見「States」表下方「Focus 為什麼不用邊框換階」)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `elevation.spec.md`
- `number-input.spec.md`
- `rating.spec.md`
- `switch.spec.md`
