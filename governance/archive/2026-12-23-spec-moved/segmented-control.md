# segmented-control.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/SegmentedControl/segmented-control.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 相鄰兩項共用的那條線:深色實量

規則留在 `segmented-control.spec.md`「狀態」。

**共用的那條線只畫一次**,由疊在上面的那一項畫(選中 > 滑過 > 右邊那一項;鍵盤聚焦只多一圈外描邊、框色不變;深色不換人畫,焦點停在選中項旁邊時選中項的框照樣完整,淺色那條線由聚焦的那一項蓋住、選中項少那一邊),兩個主題都跟畫線那一項的外框同色,外框顏色跟單獨的欄位相同。淺色的底不透明,上面那項本來就蓋住下面那條;深色的框與底都是半透明,兩項各畫一條疊在一起會比外框亮(2026-12-22 前實量:外框 85、接縫 138;灰階 0–255),所以深色把被蓋住那一項的那 1px 整欄裁掉(`--seam-yield`,`packages/design-system/src/tokens/color/semantic.css`)。原則同 `packages/design-system/src/components/SplitButton/split-button.spec.md`「四型的組成」。不改用 `--border-opaque`:它在深色是 64,整組會比旁邊單獨的欄位(85)暗一截;也不把底整圈收到框內(`bg-clip-padding`),同樣會變暗(71)。

## 停用但說明原因的分段:外部依據與範例

規則留在 `segmented-control.spec.md`「狀態」。

- **停用、但說明原因(`disabledReason`,0.1.0-beta.158,BL-096)**:「看得到但還不能用」的選項(例:方案沒有的報表期間、還沒做好的檢視)傳 `disabled` + `disabledReason="…"`(參數名沿用 DropdownMenu `packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md`「停用項的原因」)。有原因的停用項:**方向鍵停得到、Enter / 空白 / 點擊不切換、值不變**;**滑過與聚焦出 Tooltip 說原因**(DS Tooltip 預設上方 —— 分段是橫排,上下不蓋到相鄰的選項;選單直排所以改側邊,同一條「不蓋其他選項」推出相反的邊【AI 推導】),時機沿用 DS Tooltip(滑過 0.5 秒、鍵盤停到立刻出、`Esc` 收提示);**讀屏固定念原因**(`aria-disabled` + 常駐 `aria-describedby` 指向項目裡的隱藏原因,不靠 Tooltip 開著);原因不寫進項目裡(`packages/design-system/src/components/Tooltip/tooltip.spec.md`「觸發點是停用的控件」)。長相照停用(`fg-disabled`、滑過不變色、禁止符號游標),不加 ⓘ。**只有圖示時**同一顆 Tooltip 先寫名稱、下一行寫原因(兩件都不能少)。**沒有原因的停用項照上一條**(方向鍵跳過)。整組 `disabled` 時原因不生效(全組跳過)。觸控上「點一下看原因」併 BL-006。consumer 自己傳的 `onClick` / `aria-describedby` 照留(接在前面 / 合併 id)。世界級:W3C APG 工具列「in circumstances where discoverability of a function is crucial, it may be helpful if disabled controls are focusable」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>);Primer SegmentedControl 停用「Applies `aria-disabled` to the button. This will disable certain functionality, such as `onClick` events.」(<https://github.com/primer/react/blob/main/packages/react/src/SegmentedControl/SegmentedControlButton.tsx>)。範例:展示「切換任務檢視」;Calendar 的檢視切換同一套(`packages/design-system/src/components/Calendar/calendar-parts.spec.md`「檢視先開一種」);機械 `scripts/gates/browser/disabled-reason-invariant.mjs`(SC-*:停得到 / 跳過、不改值、聚焦與滑過出原因、Tooltip 在上方、Esc、無障礙樹裡 disabled + 描述;`--selftest` 6 個對照組)。
