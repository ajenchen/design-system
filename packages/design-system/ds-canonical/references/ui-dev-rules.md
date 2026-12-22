# UI 開發規則 — 深度展開

Canonical `packages/design-system/ds-canonical/rules/ui-development.md` 的 detail 版本。主章留 meta 規則(必重用既有 / 用 token / 檢查 pattern / `cn()` / 清 imports 後 runtime 驗證 / 一句話 pointer),本檔放各 sub-rule 的完整規格(以本檔 `##` 段為準,不寫數字)。

---

## 同 flex 列的互動 slot 幾何鐵律(避免 gap token 被破壞)

任何新 slot(status indicator / inline action / hover-swap button)放進既有 flex row 之前,**必須**執行 3 步 mechanical check:

1. **grep 該行既有 interactive slot 的 box 尺寸**:讀 row host spec(FileItem rich / compact 兩 mode 都用 Button iconOnly xs 24,`file-item.spec.md`「兩 mode 統一(2026-04-23 canonical)」;上限依 `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「Row action 絕對值 cap(核心原則)」);grep stories 看 consumer 傳什麼
2. **新 slot box 尺寸 = 既有 slot 尺寸**(嚴格相等):不同 → `gap-*` token 被 overflow 吃掉,實際 gap ≠ 宣告值;例外需明文 spec 註解
3. **Hover state 也要驗**:hover-bg / ring / focus outline 若超出 box 會吃進 gap 空間

**失敗案例**:2026-04-19 FileItem status-slot hover-swap 用 `ItemInlineActionButton` 16px(不符 rich 用 Button),hover-bg 24px overflow 吃掉 4px `gap-2` → status ↔ delete 實際 gap 變 ~4px 違反 8px。當時修法:rich row=56 用 Button xs 24 / compact row=24 用 Inline Action(2026-04-23 起兩 mode 統一用 Button xs 24,見上一點)。

**世界級鐵律**:同 flex 列互動元素統一 box 尺寸,gap token 才能如實呈現 — 跨元件治理層不變量,非元件內部細節。

---

## 新增數值前必先查既有 pattern(舉一反三)

寫 gap / padding / font-size / line-height / icon size / border-radius 數值前,**必 grep 系統現值**。

- `gap` → `fieldWrapperStyles`(gap-2)/ MenuItem cva / SelectionItem cva
- `padding` → `--layout-space-loose/tight` / fieldWrapperStyles `px-[var(--field-px)]`
- `font-size` → `typography.css` + item-anatomy reading/scanning 規則
- `line-height` → scanning = leading-compact 1.3,reading = default 1.5
- `icon size` → `ICON_SIZE` 常數(sm/md=16, lg=20)
- `inline action` → `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`(icon 16 / hover-bg=icon+2 / gap-2 / `fg-muted` → hover / active `fg-secondary`,往前一階不跳階)

**舉一反三**:Select inline action gap-2 → 所有元件 inline action gap-2。MenuItem description reading 14px → 所有 reading mode desc 14px。確實需要新值 → 先提理由讓 user 確認,不自決。

---

## Padding source 分層規則(三層各自 canonical)

| 層級 | 用途 | 來源 | 例 |
|------|------|------|---|
| **Chrome / Section / Card**(跨元件、密度切換)| page gutter / card padding / toolbar / dialog body | `p-[var(--layout-space-loose)]` / `p-[var(--layout-space-tight)]` | FileViewer toolbar / Dialog body |
| **元件內 slot**(結構性、不隨 density)| MenuItem row / Field wrapper / Dropdown item padding | 元件自己的內距變數;沒有變數的才寫 Tailwind `p-N` | 列的左右 = `--item-px`(預設 `--field-px` 12,清單容器可改;`../../src/patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」)/ Field = `--field-px` |
| **精確幾何**(icon ↔ text 對齊、calc-based)| 多行 Field 控件上下內距 = `(field-height - 1lh)/2 - border` | `p-[calc(...)]` / `p-[var(...)]` | `py-[var(--field-control-py-md)]`(`tokens/uiSize/uiSize.css`;Button iconOnly 已改 padding-free `aspect-square p-0`,不再用 calc 公式) |

**判斷法**:padding 會隨 density/theme 變動嗎?是 → layout-space token;元件內部 layout 結構?是 → 元件的內距變數(列 `--item-px`、欄位 `--field-px`),沒有變數才 Tailwind `p-N`;跟 icon/text/token 算出來?是 → calc()/var。

**禁止**:Chrome padding 硬寫 `p-4`(density 切換會壞)/ 元件內 slot 用 `p-[var(--layout-space-tight)]`(密度切換讓 row 結構跑掉)。

---

## Icon size 來源分層規則

Icon 尺寸按 context 分三類:

| Context | 來源 | 例 |
|---------|------|---|
| **Row primitive 內**(MenuItem / TreeItem / SelectionItem / FileItem slot)| `ICON_SIZE[size]` 讀 `RowSizeContext`(自動 size-aware) | `<ItemIcon icon={User} />` 內部走 `ICON_SIZE[contextSize]` |
| **Button startIcon / endIcon** | Button 自己 mapping(固定 16/16/20 by size)| `<Button size="lg" startIcon={Save} />` 自動走 20px |
| **一次性 / 非 row / 非 Button**(chrome / decorative / toolbar)| inline `size={n}`,**n 必對齊 uiSize token**(16/20/24,不自創)| `<FileIcon size={16} />` |

**禁止**:Tailwind `w-4 h-4` / `size-4` 表達 icon size(是 dimension 非 semantic)/ Row 內手刻 `<Icon size={16} />` 繞過 Context(density 切換不聯動)/ 自創非 uiSize 值(`size={18}` / `size={22}`)。

---

## 小尺寸 icon stroke 補償 canonical(SSOT,2026-06-12 codify)

**機制(3 層,2026-06-12 修正後)**:lucide SVG 等比縮放(stroke 隨尺寸自動變細)→ ① DS 全域預設 = **1.75**(`styles/base.css` `.lucide[stroke-width='2']`,只覆寫**沒有** explicit prop 的 icon;比 lucide 原廠 2 輕一階的整體風格)② component 顯式 `strokeWidth` prop → attribute 直接生效(補償用此)③ 本 DS **不用 `absoluteStrokeWidth`**(那是鎖絕對 px;我們要的是「小尺寸**相對**更粗」)—— 唯一例外:Pill 家族後綴的下拉箭頭(`tokens/uiSize/icon-size.ts` `DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`,盒縮小線不變細),規則住 `components/Button/button.spec.md`「下拉箭頭的尺寸」(user 2026-11-28 核准 C,BL-043)。
**⚠️ 失敗 anchor(2026-06-12,user 視覺抓到)**:base.css 原寫 `.lucide { stroke-width: 1.75 }` 無條件 → CSS class 蓋過 SVG attribute → 全 DS strokeWidth prop 自 2026-04-08 起**從未真渲染**(Checkbox 勾實畫 0.80px 而非設計的 1.50px;2026-05-18「3.5 vs 3 看不出差別」的視覺測試兩者其實都是 0.875px = 證據已被污染)。M2/M32 教訓:icon 粗細宣稱必驗 rendered DOM computed style + pixel,不可信 prop。

**三個 bucket**(邊界判準 = 「控件內的裸線條 state glyph」才補償):

| Bucket | 成員 | 規則 | 實畫 |
|------|------|------|------|
| **控件 state glyph**(裸 Check / X / Minus,線條稀疏,縮小後視覺權重不足)| Checkbox check/minus、Switch thumb check、Steps indicator、PeoplePicker avatar dismiss X | **12px → strokeWidth 3;16-20px → 2.5** | 1.5 / 1.67-2.08 |
| **其他所有 icon**(Button startIcon、menu/chrome/toolbar icon、status icon 如 CircleCheck/Info/TriangleAlert — 自帶外框或與文字並排,跟文字 weight-matched)| Notice(Alert 家族)、FileItem status、ProgressBar status affix、Button、MenuItem…(DS 99% icon)| **不傳 prop → 全域 1.75** | 1.17 @16px / 1.46 @20px / 1.75 @24px |
| **大型 illustrative**(≥32px)| Coachmark | 顯式調細 1.75(= 跟全域同值,語意上是「放大不增重」)| 2.33 @32px |

fill-only shape(Rating Star `stroke="none"`、Radio dot `fill-current`)無此規則。

**世界級對照**:SF Symbols 小 scale 非線性縮、stroke 隨文字 weight 補償(WWDC19 #206「it's not just linearly-scaled, the stroke thickness is adjusted」);Material Symbols opsz 軸自動小尺寸相對加粗(developers.google.com/fonts/docs/material_symbols「For the image to look the same at different sizes, the stroke weight changes as the icon size scales」);Carbon 線性縮但 16px 專屬重繪 override 集中在 checkmark/chevron 類 = 同樣只特調小 state glyph(github.com/carbon-design-system/carbon icons src 實測 68 個 16px override)。

**值的 SSOT**:`checkbox-box.tsx` `checkStrokeWidth {sm:3, md:3, lg:2.5}`(2026-05-18 user 視覺證拍板);Switch `SPECS.checkStroke` / Steps `strokeWidth={2.5}` / PeoplePicker dismiss X 對齊此表。改值先改 checkbox-box.tsx 再同步全家族(M17)。
