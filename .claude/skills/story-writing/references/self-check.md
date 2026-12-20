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

- 比對建置前後的 ID。新增、改名、移動或刪除造成 ID 變動時，同一個提交更新範例清單與無障礙基準。逐一核對舊連結、量測和測試，交代原本的操作可在哪裡重現。
- 涉及元件程式時另跑 `npm run build:lib`。建置、無障礙和其餘 CI 檢查依工作流程安排。

## 在 Storybook 驗證

- [ ] 在文件頁從標題找到問題，能分辨相近例子的用途。沒有重複預覽、失效連結或互相遮擋的浮層。
- [ ] 改自動文件排版時，切換密度確認正文間距不變，預覽維持指定密度，Controls 不受正文排版影響。DS 提供文件樣式後，Storybook 和 Workspace 共用同一入口，同步移除兩端對應的本地定義與重複規則。用同一段內容在兩邊核對結果。
- [ ] 從獨立範例走完任務，再用鍵盤重做。確認焦點、錯誤提示和復原方式。改過的 Controls 能切換和還原。
- [ ] 適用時切換主題、密度或視窗寬度。設計規格依[檢閱器步驟](anatomy-standard.md#元件檢閱器)核對受影響的部位。
- [ ] 依 `story-rules.md` 的「規格與範例雙向檢閱」驗證未展示的情境和選擇分界。區分已驗證的結果、推論與未量項目。
