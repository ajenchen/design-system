# radio-group.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/RadioGroup/radio-group.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## Tab 停留點與橫排的修正經過(2026-11-05 / 11-26)

規則留在 `radio-group.spec.md`「A11y 預設」。

**Focus**:Radix primitive 以 roving tabindex 管理群組內焦點(整組只佔一個 Tab 停留點,方向鍵在選項間移動);**非** focus trap——Tab 仍會離開群組、跳到下一個表單欄位。聚焦時顯示焦點框:全域 `:focus-visible` 外描邊(往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;radio-group.tsx 不寫任何焦點 class,也不寫 `outline-none`,per design-system focus-visible canonical)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。「整組只佔一個 Tab 停留點、停在已選 / 第一個可用的圓」由 `scripts/gates/browser/radio-group-tab-stop-invariant.mjs` 真按 Tab / Shift+Tab 量(2026-11-05 起;2026-06-05 409b91da 到 11-05 之間 `RadioGroupItem` 明寫的 `tabIndex={undefined}` 蓋掉 Radix roving,每個圓各一個停留點)。同一支閘也量排列方向:`orientation="horizontal"` 的群組選項在同一列、相鄰選項間距 = Checkbox 展示頁「水平排列」實量值,直排群組相鄰選項列距 = 0(2026-11-26 起;之前根節點寫死 `grid`,橫排只改了方向鍵)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。
