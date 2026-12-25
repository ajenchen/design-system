<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v35 的證據(2026-12-25)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v35 只補一句:逐狀態對照收據在本機拍。
> 證據類別:讀 `.github/workflows/ci.yml` 與同一台機器的實測。做法沒有變,是把已經這樣做的寫明。

## 改之前:兩句兜不起來

同一段派工規則裡,一句說有 CI 時要瀏覽器的檢查交 CI,另一句要交件附逐狀態對照收據。收據要開瀏覽器,可是 `.github/workflows/` 裡沒有任何一步跑 `scripts/tools/state-compare.mjs`。照第一句做的人會等一個不存在的 CI 步驟。

## 本機拍要多久

2026-12-25,4 核心的雲端機器、`--jobs=6`、表格的 37 則範例、深淺色與四種狀態共 944 格:

| 步驟 | 起點那一份 | 修後那一份 |
|---|---|---|
| 建置套件與 Storybook | 約 104 秒 | 約 98 秒 |
| 拍圖 | 266 秒 | 270 秒 |

一包通常只改到幾則範例,用 `--filter` 只拍那幾則,比這更短。

## 沒做的

不把這一步搬進 CI:收據要比的是起點與修後兩份建置,CI 每次只建一份;多建一份要多佔一個 runner,沒有量過划不划算。
