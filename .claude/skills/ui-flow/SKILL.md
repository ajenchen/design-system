---
name: ui-flow
description: 使用者要把完成或進行中的互動原型整理成功能操作流程、UI flow、Storybook 交接畫布，或更新流程並用 DS Dev Mode 檢閱設計規格時使用。從實際操作產生可重播的畫面、分支和可直達的規格連結。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/ui-flow/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 -->

# 從原型產生 UI Flow

## 交付

把已完成的互動原型整理成可操作、可檢閱的 Storybook 流程。讓讀者看得出從哪裡開始、在哪裡做什麼、結果是什麼，也能進入該狀態繼續操作或量測。

1. **走過原型。** 讀現有 story、原型、規格及測試。找出功能入口、角色、先決條件與成功結果。先用隔離的假資料走一次，固定時間、尺寸、語言、主題和密度。不要接正式帳號、呼叫寫入服務或把資料送到外部。
2. **選擇必要畫面。** 依最常見的任務排序，用增、查、改、刪查漏。保留會改變決定的取消、失敗復原、權限與資料保留差異。同一狀態只定義一次，換文案、顏色或筆數即可推得的情境合併。未實作或不能重播的分支列為待確認。
3. **接上共用畫布。** 依[接入方式](references/build.md)重用原型及套件提供的畫布、重播和檢閱。放在哪裡、怎麼命名、一則放多少，照已安裝的 `@qijenchen/storybook-config/README.md`「放在哪裡、怎麼分」。產品端維護流程圖資料、操作與取景。每格保留完整產品視窗與浮層。連線從實際控制項出發，鍵盤操作標明按鍵。禁止手填座標、重畫畫面、複製元件樣式或另建網站。
4. **實際驗收。** 依[驗收標準](references/review.md)重播、量測並逐條比對。首次點畫面就開啟 DS Dev Mode，原位檢閱取景規格，不開新分頁也不執行產品動作。要查原始規則或模擬狀態，在面板按「檢查原型」。點畫面標題，把那張畫面放到最適合畫布的大小。要操作原型，按標題後方的外開按鈕，在新分頁單獨開啟該狀態。檢閱中仍可外開。切回畫布保留視野，切回原型保留草稿。
5. **交件。** 提供流程畫布、關鍵狀態直連、來源版本、可重現的檢查紀錄和未決事項。依需要從同一份資料輸出 Mermaid。未定案的畫面標明原型。正式交接沿用專案的產品稽核和交付程序。遵守當次授權範圍。
