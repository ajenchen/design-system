# bulk-action-bar.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/BulkActionBar/bulk-action-bar.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 角色在 toolbar 與 group 之間改兩次的經過

規則留在 `bulk-action-bar.spec.md`「a11y 預設」。

- BulkActionBar 整體用 `role="toolbar"` + `aria-label`(default `"批次操作"`,由 `labels.ariaLabel` 決定,可 override)。走得到的控件少於 3 顆(只有清除與一個動作)時是 `role="group"`、每顆一站、方向鍵不接 —— APG「Use toolbar as a grouping element only if the group contains 3 or more controls.」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>;門檻 `TOOLBAR_MIN_CONTROLS`)。**2026-12-19 改回 toolbar(BL-633)**:user 2026-12-19(BL-633 source[8])對「工具列要不要一律整條只停一次 Tab,再用方向鍵切換」回「「工具列要不要一律整條只停一次 Tab，再用方向鍵切換。」這個確保符合我們一致ds設計與言且不違背世界級的設計就照你建議」(條件 = 一致設計語言 + 不違背世界級,核對見 keyboard-model-canonical.md 同節);方向鍵由 `patterns/action-bar/toolbar.tsx` Toolbar 帶進來(`lib/toolbar-keyboard.ts` `useToolbarKeyboard`,判定在 `lib/roving-list-keyboard.ts`),規則住 `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」。2026-07-06 降為 `group` 的理由是「宣告 toolbar 卻沒有方向鍵 = 空承諾」(APG「Left Arrow: Moves focus to the previous control.」「Right Arrow: Moves focus to the next control.」https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/toolbar/toolbar-pattern.html#L59-L72);方向鍵補上後那條理由不再成立。

## 批次動作一律 tertiary 的來歷

規則留在 `bulk-action-bar.spec.md`「Slot」。

- **`actions`**:consumer 提供 **md** Buttons(放不下時自動收進「⋯」,見上方「寬度邊界」;size rationale 見「Size canonical」);**一律 `variant=tertiary`**(含 destructive — `Trash` 等 icon + label 已辨識危險)— **不用 primary、destructive 不上 danger 紅填色**(2026-07-17 da3 決策清單第 19 題記為定案、查無 user 原話 —— 2026-12-06 knowledge-prune 改標 AI 推導;理由:批次刪除鈕點下去是**開確認 dialog**非直接刪,紅色強調留給 dialog 內確認最終不可逆 action;對齊 UX Movement / GitLab Pajamas「紅留給不可逆最終確認」;原指標『Inline destructive 不用高強調』在 button.spec.md 查無此節,來源不明)

## 停用動作與焦點接力的更正紀錄

規則留在 `bulk-action-bar.spec.md`「a11y 預設」。

- Disabled action(無權限等)用 Button `disabled` + `disabledReason="…"` 解釋(元件自己掛 Tooltip、讀屏念原因、Tab 停得到;`packages/design-system/src/components/Button/button.spec.md`「disabled」停用但說明原因),**不藏 action**(避免 user 困惑)。不要自己在原生 `disabled` 鈕外面包 Tooltip —— 原生停用鈕 Tab 停不到,鍵盤與讀屏使用者拿不到說明(2026-12-10 BL-379 M-10 更正;2026-12-18 理由更正:原生停用鈕現在也保留指標事件,`packages/design-system/src/components/Button/button.tsx` 基底 class 旁 2026-09-29 那段註解)
- **焦點接力(2026-09-29,待辦總帳 N46)**:選取清空 / 批次動作把選取消掉時本列整個卸載;鍵盤焦點若正停在列內(清除 × 或動作鈕),元件把焦點還給「進入本列之前」的元素(focus 事件的 relatedTarget,通常是列的勾選框或表格),同 Dialog 的 return-focus 契約;那個元素已不在文件裡就不動;從「⋯」選單裡按的動作一樣還。沒有新 prop(內建 fallback,`meta-patterns` M23(f))。閘:`bulk-action-bar.stories.tsx`「清除後焦點回到勾選框」play(story-demo-focus 閘載入每支 story 並跑 play;2026-12-19 同一支 play 也驗 → / ← 換鈕與「下載」不在 Tab 路上)
