# UI 開發規則 — 深度展開

`packages/design-system/ds-canonical/rules/ui-development.md`「UI 開發 4 條核心」指過來的細節,做到哪一件讀哪一段。

---

## 同 flex 列的互動 slot 幾何鐵律(避免 gap token 被破壞)

同一列的互動元素要用同一個外框尺寸,`gap` 寫多少、畫面上才會是多少。新 slot(status indicator / inline action / hover-swap button)放進既有 flex row 之前,**必須**照三步檢查:

1. **grep 該行既有 interactive slot 的 box 尺寸**:讀 row host spec(FileItem rich / compact 兩 mode 都用 Button iconOnly xs 24,`file-item.spec.md`「Actions（suffix,row dedicated region canonical）」;上限依 `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「Row action 絕對值 cap(核心原則)」);grep stories 看 consumer 傳什麼
2. **新 slot box 尺寸 = 既有 slot 尺寸**(嚴格相等):不同 → `gap-*` token 被 overflow 吃掉,實際 gap ≠ 宣告值;例外需明文 spec 註解
3. **Hover state 也要驗**:hover-bg / ring / focus outline 若超出 box 會吃進 gap 空間

**失敗案例**(2026-04-19):FileItem 的狀態位置滑過時換成 16px 的 `ItemInlineActionButton`,同一列的刪除鈕卻是 24px 的 Button。當時滑過的底色是 24px,比 16px 的框每邊多 4px,宣告 8px 的 `gap-2` 只剩約 4px。現在底色 = 圖示 + 2px,每邊只多 1px,吃掉的少了;但外框一個 16、一個 24,還是要改成一樣大。

---

## 新增數值前必先查既有 pattern(舉一反三)

寫 gap / padding / font-size / line-height / icon size / border-radius 數值前,**必 grep 系統現值**。

- `gap` → `fieldWrapperStyles`(gap-2)/ MenuItem cva / SelectionItem cva
- `padding` → `--layout-space-loose/tight` / fieldWrapperStyles `px-[var(--field-px)]`
- `font-size` → `typography.css` + item-anatomy reading/scanning 規則
- `line-height` → scanning = leading-compact 1.3,reading = default 1.5
- `icon size` → `ICON_SIZE` 常數(sm/md=16, lg=20)
- `inline action` → `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`(icon 16、大尺寸的列 20 / hover-bg=icon+2 / gap-2 / `fg-muted` → hover / active `fg-secondary`,往前一階不跳階)

**舉一反三**:Select inline action gap-2 → 所有元件 inline action gap-2。MenuItem description reading 14px → 所有 reading mode desc 14px。

**確實需要新值** → 先提理由讓 user 確認,不自決。user 同意之後放哪裡,照 `packages/design-system/src/tokens/token-system.spec.md` 判斷流程第 0 題;不開 token 的寫在元件自己的檔裡,不是常識值就加一行註解寫為什麼。

---

## Padding source 分層規則(三層各自 canonical)

| 層級 | 用途 | 來源 | 例 |
|------|------|------|---|
| **Chrome / Section / Card**(跨元件、密度切換)| page gutter / card padding / toolbar / dialog body | `p-[var(--layout-space-loose)]` / `p-[var(--layout-space-tight)]` | FileViewer toolbar / Dialog body |
| **元件內 slot**(結構性、不隨 density)| MenuItem row / Field wrapper / Dropdown item padding | 元件自己的內距變數;沒有變數的才寫 Tailwind `p-N` | 清單、選單、浮層裡的列,左右 = `--item-px`(預設 `--field-px` 12,清單容器可改);頁面側欄的列是 chrome,左右 = `--layout-space-loose`(正本 `../../src/patterns/element-anatomy/item-anatomy.spec.md`「Row primitives 必須共用的規格」的「水平 padding」)/ Field = `--field-px` |
| **精確幾何**(icon ↔ text 對齊、calc-based)| 多行 Field 控件上下內距 = `(field-height - 1lh)/2 - border` | `p-[calc(...)]` / `p-[var(...)]` | `py-[var(--field-control-py-md)]`(`tokens/uiSize/uiSize.css`) |

**判斷法**:padding 會隨 density/theme 變動嗎?是 → layout-space token;元件內部 layout 結構?是 → 元件的內距變數(清單與浮層的列 `--item-px`、欄位 `--field-px`),沒有變數才 Tailwind `p-N`;跟 icon/text/token 算出來?是 → calc()/var。

**禁止**:Chrome padding 硬寫 `p-4`(density 切換會壞)/ 元件內 slot 用 `p-[var(--layout-space-tight)]`(密度切換讓 row 結構跑掉;頁面側欄的列算 chrome,左右用 `--layout-space-loose` 不在此限)。

---

## 絕對定位貼齊容器的邊

要貼齊容器右緣或下緣,用 CSS 的 `right` / `bottom` 錨定。量到的容器寬只用來限制範圍和做動畫;量不到時也要能正確顯示,不用 `visibility:hidden` 等量測。

**為什麼**:用量到的寬去算 `left`,溢出、捲軸、`ResizeObserver` 會互相追,元素卡在看得到的範圍外或消失。

---

## Icon size 來源分層規則

Icon 尺寸按 context 分三類:

| Context | 來源 | 例 |
|---------|------|---|
| **Row primitive 內**(MenuItem / TreeItem / SelectionItem / FileItem slot)| `ICON_SIZE[size]` 讀 `RowSizeContext`(自動 size-aware) | `<ItemIcon icon={User} />` 內部走 `ICON_SIZE[contextSize]` |
| **Button startIcon / endIcon** | Button 自己 mapping(固定 16/16/20 by size)| `<Button size="lg" startIcon={Save} />` 自動走 20px |
| **一次性 / 非 row / 非 Button**(chrome / decorative / toolbar)| inline `size={n}`,**n 只用 16 / 20**,不自創,也不能省略(lucide 預設是 24)。例外:控件裡的狀態記號(勾、減、叉)10–12px、≥ 32px 的大型插圖(兩種的線條粗細見下一段)、品牌標誌;其餘例外,和產品自己要用 24 怎麼寫,看 `tokens/uiSize/uiSize.spec.md`「Icon 尺寸 Tier」| `<FileIcon size={16} />` |

**禁止**:Tailwind `w-4 h-4` / `size-4` 表達 icon size(是 dimension 非 semantic)/ Row 內手刻 `<Icon size={16} />` 繞過 Context(density 切換不聯動)/ 自創非 uiSize 值(`size={18}` / `size={22}`)。

---

## 小尺寸 icon stroke 補償 canonical(SSOT,2026-06-12 codify)

**機制**:lucide 圖示等比縮放,越小線條越細。
1. DS 全域預設 = **1.75**(`styles/base.css` `.lucide[stroke-width='2']`,只管**沒有**自己寫 `strokeWidth` 的 icon)
2. 元件自己寫 `strokeWidth` → 直接生效,補粗用這個
3. **不用 `absoluteStrokeWidth`**(那是鎖絕對 px;我們要的是小尺寸**相對**更粗)。唯一例外:Pill 家族後綴的下拉箭頭(`tokens/uiSize/icon-size.ts` `DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`,盒縮小線不變細),規則住 `components/Button/button.spec.md`「下拉箭頭的尺寸」(user 2026-11-28 核准 C,BL-043)

線條粗細要量算出來的樣式值和畫面像素,不能只看參數:全域 CSS 曾經蓋掉參數,補粗的寫法兩個月沒有真的生效(經過見 `styles/base.css` 那一段註解)。那段期間「3.5 跟 3 看不出差別」的比較,兩邊其實都畫成 0.875px,不能當這組值的證據。

**三個 bucket**(邊界判準 = 「控件內的裸線條 state glyph」才補償):

| Bucket | 成員 | 規則 | 實畫 |
|------|------|------|------|
| **控件 state glyph**(裸 Check / X / Minus,線條稀疏,縮小後視覺權重不足)| Checkbox check/minus、Switch thumb check、Steps indicator、PeoplePicker avatar dismiss X | **10-12px → strokeWidth 3;16-20px → 2.5** | 1.25-1.5 / 1.67-2.08 |
| **其他所有 icon**(Button startIcon、menu/chrome/toolbar icon — 自帶外框或與文字並排,跟文字 weight-matched)| Button、MenuItem、說明鈕 ⓘ…(DS 99% icon)| **不傳 prop → 全域 1.75** | 1.17 @16px / 1.46 @20px / 1.75 @24px |
| **大型 illustrative**(≥32px)| Coachmark 裡的大圖示(使用端傳入)| 寫明 1.75(= 跟全域同值:放大不增重)| 2.33 @32px |

fill-only shape(Rating Star `stroke="none"`、Radio dot `fill-current`、狀態圖示 `STATUS_ICON`)無此規則。

**世界級對照**:SF Symbols(WWDC19 #206)與 Material Symbols(<https://developers.google.com/fonts/docs/material_symbols>)縮小時線條都相對加粗;Carbon 平常等比縮,只為 16px 的勾與箭頭另外重畫(github.com/carbon-design-system/carbon 的 icons 原始碼)。

**值的 SSOT**:`checkbox-box.tsx` `checkStrokeWidth {sm:3, md:3, lg:2.5}`(2026-05-18 user 視覺證拍板;當時補粗還沒生效,2026-06-12 修好後才真的畫出來);Switch `SPECS.checkStroke` / Steps `strokeWidth={2.5}` / PeoplePicker dismiss X 對齊此表。改值先改 checkbox-box.tsx 再同步全家族(M17)。

## 單元測試的環境(jsdom)也要掛得上

(2026-12-27 BL-1450,AI 判斷)產品的單元測試通常在 jsdom 裡跑,那裡沒有排版,也沒有 `CSS`、`getAnimations`、`elementFromPoint`、`scrollTo`、`scrollIntoView` 這些瀏覽器功能。每個公開元件在沒有這些功能的環境裡掛得上、改得了、拿得掉:用到時先看有沒有(`el.scrollTo?.(…)`、沒有 `el.getAnimations` 就不做),沒有就當作沒有那個效果,不報錯。

- 選擇器裡的 id 一律用 `lib/attr-value.ts`,不用 `CSS.escape`(eslint 擋)。
- 第三方套件自己要的,產品的測試自己補:`Carousel` 要 `IntersectionObserver`(embla);有清單的(`Select`、`Combobox` 等,cmdk)與鍵盤拖曳(dnd-kit)要 `scrollIntoView`;Radix 的元件要 `ResizeObserver` 與指標捕獲。
- 閘:`scripts/gates/browser/unit-test-dom-invariant.mjs`(`npm run test:unit-test-dom`),每個元件一列。
