# 分割按鈕(BL-008)合回草稿的保存(交接用,不併進任何版本)

雲端容器回收後 `tmp/merge168/split/` 會消失,這裡存一份給下一個對話。這個分支只放交接檔,**不要合併**。

- `split.json`:合回草稿(`--check-draft` 結果見 `check-draft4.log`:只剩 stateCompare 一項,新元件在起點建置沒有範例可比,屬檢查缺口)
- `manifest.json`、`split-review.md`:合回點 manifest 與規格核對報告
- `gen-draft.mjs` → `gen-draft2.mjs <草稿> <head>` → `gen-draft3.mjs <草稿>`:依序重產草稿(在 DS checkout 根目錄跑,草稿放 `tmp/merge168/split/split.json`)
- `handover-ds-split-button.md`:擁有者 2026-12-21 給分割按鈕的規格與核准

用法:`mkdir -p tmp/merge168/split && cp handover/b168-split/{split.json,manifest.json,split-review.md} tmp/merge168/split/`,
再 `node scripts/gates/static/merge-point.mjs --check-draft tmp/merge168/split/split.json`。
`--apply` 被 BL-773 擋(168 主線 13 次合併沒進 `governance/merge-points/ledger.json`,只能由 `scripts/tools/agent-token-readback.mjs` 寫)。

注意:`split.json` 裡擁有者原話有 4 處提到審查用的模型名稱,repo 檔案不能寫模型名稱,這份已換成「〔審查用的模型〕」;
套用前若要逐字原話,以 claude.ai 上這一輪對話的原文為準,但寫進 repo 時同樣不能出現模型名稱。
