# inline-action.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 焦點框往外的逐站點量測(2026-09-10)

規則留在 `inline-action.spec.md`「互動狀態」。

| focus-visible | `outline: 2px solid var(--ring)`,**往外**(offset +2px,吃 `styles/base.css` 全域規則,元件不寫任何 class) | focus-canonical「問題二」:2026-09-10 逐站點實測 —— 26 個真實站點 × sm/md/lg,四周最小淨空 5–192px(最小值 4.00 = Breadcrumb 兩側分隔符,canonical「4.00 算放得下」),DPR2 逐像素數框帶零裁切。**列不裁它**:截斷是 label 自己的 `truncate`(兄弟節點),不是祖先。**Tag 宿主**(h-6 + 1px 邊框 + `overflow-hidden` → 淨空 3px、sm 1px)依 canonical「往內由外層元件承擔」,那一處的 `focus-ring-inset` 在 `tag.tsx` TagDismiss(先前誤把這個量測套到整個元件種類的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。對照 SidebarMenuAction 同樣往外 |

## 中性底 Tag 與各宿主的圖示色現況清單

規則留在 `inline-action.spec.md`「Icon 色彩（按 host 分兩類,2026-04-21 D6 矛盾解）」。

| Host | 規則分類 | Icon 色 |
|------|---------|--------|
| Field / Input / NumberInput / DatePicker / Combobox endAction | neutral host | `fg-muted` → `fg-secondary` |
| TreeItem / Menu / DropdownMenu inline action | neutral host | `fg-muted` → `fg-secondary` |
| Tag dismiss(**neutral subtle**) | **neutral host** | `fg-muted` → `fg-secondary`(`bg-secondary` 是中性宿主,依上方判斷法走預設分支;2026-07-30 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)|
| Tag dismiss(**有色 variant / solid**) | colored host | 繼承 Tag 文字色 |
