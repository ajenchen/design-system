# split-button.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/SplitButton/split-button.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 往上疊的先後:各家做法與推導

規則留在 `split-button.spec.md`「四型的組成」。

- **往上疊的先後:滑過 < 聚焦 = 選單開著**。滑過時框變色,那一半疊在另一半上面,四邊才完整露出:Ant compact([來源](https://github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts#L34-L47))、Primer ButtonGroup([來源](https://github.com/primer/react/blob/main/packages/react/src/ButtonGroup/ButtonGroup.module.css#L36))都這樣做。鍵盤聚焦與選單開著再高一層,同 `packages/design-system/src/components/FieldControlGroup/field-control-group.spec.md`「聚焦 / 開著壓過滑過(已定,2026-11-13)」—— 滑鼠停在另一半時,焦點框仍是四邊都 2px;shadcn button-group 也讓聚焦的那一顆往上疊([來源](https://ui.shadcn.com/r/styles/new-york-v4/button-group.json),`focus-visible:z-10`)。停用的不往上疊。【AI 推導:user 沒有逐字定這一條,是讓「共用一條框」在滑過與聚焦時成立的必要條件】

## 焦點框由往外改往內(2026-12-22)

規則留在 `split-button.spec.md`「四型的組成」。

- **鍵盤焦點框往內畫**:另一半緊貼著(淨空 0),往外畫會壓在它上面 —— 照 `packages/design-system/ds-canonical/references/focus-canonical.md`「問題二」(四周淨空 < 4px 才往內);primary 的底色就是主色,藍線看不見,用同檔「填色元素上的內描邊」那條白線。【AI 推導:套用既有的焦點框規則;2026-12-22 前寫的是往外畫、靠往上疊露出,`focus-geometry-browser-audit.mjs` 量到壓到另一半】

## 世界級對照表後的說明(附各家來源)

規則留在 `split-button.spec.md`「世界級對照(2026-12-21 讀過原始碼)」。

本元件與 Carbon 同:主要型空 1px、選單以整組為基準([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/combo-button/_combo-button.scss#L19-L22));有框型與 Ant([來源](https://github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts#L34))/ Primer([來源](https://github.com/primer/react/blob/main/packages/react/src/ButtonGroup/ButtonGroup.module.css#L8))同:共用一條框。Material 3 的交接處圓角不採([來源](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/SplitButton.kt#L214-L229);user 定「交接處沒有圓角」)。
