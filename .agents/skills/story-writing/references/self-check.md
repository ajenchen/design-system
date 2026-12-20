# Story 自我檢查清單

寫完 / 審時逐條打勾:

- [ ] 所有範例文字是真實產品可能出現的句子(不是 Option A/B/C、不是「按鈕一」)
- [ ] 每個範例可追溯到世界級 SaaS 或常見業務場景(能說出「這參考 Jira / Stripe / Notion 哪個功能」)
- [ ] 沒有極端不現實案例(50 個 filter、5 層 dialog、單 button 寫滿 3 行)
- [ ] 「人」test 通過(遮標題光看元件懂情境)
- [ ] 已做雙向檢閱，能說出刪掉一例的具體損失，已用未示範情境和反例驗證選擇界線。
- [ ] 範例說明(`ExampleCaption`)/ note 沒有 spec 代號(Rule A、Variant X)或抽象符號表達式
- [ ] Rule note 傳達原則(「為什麼」),不只是結論(「是什麼」)
- [ ] 檔內註解語言一致(中文檔純中文、英文檔純英文,不中英夾雜)
- [ ] 檢閱器依 `anatomy-standard.md` 驗過預設、切換、還原和適用環境。色彩與尺寸對照可追溯到實作。

## 交付前最後一輪

- [ ] 在 DS repo 跑 `node scripts/gates/static/check-three-layer-stories.mjs --check` 和 `npm run test:content-quality`。公開導讀能說明用途，每則都多教一件事，測試樣本沒有佔用公開位置。
- [ ] 依 `rules/work-process.md` 重用或按需建置 Storybook。查看受影響的文件頁和獨立範例，操作 Controls 和鍵盤，確認沒有重複預覽或焦點遺失。
- [ ] 核對範例 ID。新增或改名時在同一提交更新範例清單及無障礙基準，依 `rules/work-process.md` 執行。
- [ ] `npm run typecheck:stories` 無錯(story 檔的型別;動到元件 .tsx 再加 `npm run build:lib`。根目錄 `npx tsc --noEmit` 一個檔都不檢查,不算)
- [ ] dark mode 切換正常(色塊 / 文字色自動更新)
- [ ] density 切換正常(若元件屬 field-height family)
