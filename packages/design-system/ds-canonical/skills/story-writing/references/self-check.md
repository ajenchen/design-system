# 交付檢查

## 自動檢查

以下指令為 DS repo 專用，在根目錄執行。其他專案依 `rules/work-process.md` 的使用端流程驗證。

```sh
node scripts/gates/static/check-three-layer-stories.mjs --check
npm run test:content-quality
node scripts/gates/static/check-story-linkto-targets.mjs --check
npm run story-quality:check
npm run typecheck:stories
```

- 核對增刪前後的 ID。新增或改名時，在同一個提交更新範例清單與無障礙基準。刪除時確認清單、基準及引用都沒有失效項目。
- 涉及元件程式時另跑 `npm run build:lib`。建置、無障礙和其餘 CI 檢查依工作流程安排。

## 在 Storybook 驗證

- [ ] 在文件頁從標題找到問題，能分辨相近例子的用途。沒有重複預覽、失效連結或互相遮擋的浮層。
- [ ] 從獨立範例走完任務，再用鍵盤重做。確認焦點、錯誤提示和復原方式。改過的 Controls 能切換和還原。
- [ ] 適用時切換主題、密度或視窗寬度。設計規格依[檢閱器步驟](anatomy-standard.md#元件檢閱器)核對受影響的部位。
- [ ] 依 `story-rules.md` 的「規格與範例雙向檢閱」驗證未展示的情境和選擇分界。區分已驗證的結果、推論與未量項目。
