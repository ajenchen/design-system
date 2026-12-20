<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v24 的證據(2026-12-20)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v24 ——「合回點」每版目標覆蓋核對那一句拿掉「現行指定見 `governance/backlog/goal-coverage.json` 的 `reviewerModel`」,改成「由沒參與這一版規劃的模型做(不指定是哪一個)」;`scripts/lib/defense-health.mjs` 不再拿合回點紀錄讀出的模型去比 `reviewerModel`。
> 證據類別:出處查證(指定模型是誰寫的)+ 合回點帳本實測花費 + 兩面對照。AI 判讀,不是 user 決定。
> 待辦:BL-753 ①(0.1.0-beta.168 包 fable-scope)。

## 1. 指定模型的出處:AI 寫的,不是 user 定的

- `reviewerModel` 是 v12 加進來的:`governance/planning/2026-12-08-work-process-evidence-v12.md` 第 4 節寫「由 `governance/backlog/goal-coverage.json` 的 `reviewerModel` 指定、沒參與這一版規劃的模型」。
- 它推導自的 user 原話(BL-279 source[2])是「你可以評估是否要讓fable 5.2超高算力在最需要他的地方加入，確保整個是有被聰明的模型驗證看過的」——「可以評估」被寫成一條固定的模型設定(M36(a) 升格)。
- user 之後的原話(逐字):
  - 2026-12-19T15:52:57.873Z(session 9ad80e37):「我他媽從來沒有說過要指定模型吧？」
  - 2026-12-19T17:00:04.101Z(session 9ad80e37):「必須要我主動提起才會用fable」
- 規則要的性質是「沒參與這一版規劃」(獨立),不是某一個模型;拿模型名字當判準是 M37 的代理(那個名字在換模型、或規劃者自己就是那個模型時,跟「獨立」分開)。

## 2. 實測花費(合回點帳本 `governance/merge-points/ledger.json`,包名 goal-review 那一包的 tokens.total)

| 合回點 | 版 | 對話紀錄讀出的模型 | tokens.total |
|---|---|---|---|
| b162-mp5 | 0.1.0-beta.162 | claude-fable-5-2 | 9884817 |
| mp13 | 0.1.0-beta.163 | claude-fable-5-2 | 16308505 |
| mp14 | 0.1.0-beta.164 | claude-fable-5-2 | 19170799 |
| 165-mp1 | 0.1.0-beta.165 | claude-fable-5-2 | 26257141 |
| 166-mp1 | 0.1.0-beta.166 | claude-fable-5-2 | 22865764 |
| 167-mp2 | 0.1.0-beta.167 | claude-fable-5-2 | 55063258 |
| 168-mp55 | 0.1.0-beta.168 | claude-fable-5-2 | 17235563 |

七版每一版都派 Fable;`defense-health.mjs` 的模型比對讓「換一個沒參與規劃的模型」在 release:status 變成發現(`goal-review/model-<版號>`),所以每版都只能派它。v24 之後由協調者照「沒參與這一版規劃」挑,不再被指定綁住。

## 3. 兩面對照

- 改之前(4b5b1e7c6):`goalCoverageHealth` + `defenseFindings`,ledger 裡 goal-review 那一包的模型是 `claude-opus-5-5` → `defense-health/goal-review/model-<版號>`(test-defense-health.mjs 舊 1332 行那一格)。
- 改之後:同一份輸入 → 沒有發現;goal-review 那一包不在帳本 → 照舊「量不到」(`defense-health/unmeasured/goal-review-model/<版號>`,核對有沒有真的跑過仍要對得到帳本);這一版沒有 review 紀錄 → 照舊 `goal-review/version-<版號>`。三格寫在 `scripts/tests/lib/test-defense-health.mjs`。

## 4. 改了什麼(只當出處)

- `work-process.md`「合回點」那一句與版本紀錄一列;`scripts/lib/defense-health.mjs` 拿掉模型比對;`infra/governance/schemas/goal-coverage.schema.json` 的 `reviewerModel` 改成已退場(不再必填);`goal-coverage.json` 那一欄由合回點草稿操作拿掉(待辦正本與目標缺口表只交草稿)。
- 其他寫到 `reviewerModel` 的讀者一起改:`governance/backlog/README.md`、`knowledge-prune/references/prune-dimensions-d5-d10.md`、`failure-class-registry.json` 那一條 textOnlyRules 的理由。

## 5. 開場固定載入

改前實量 83,583 bytes(整合分支 tblb-r3 4b5b1e7c6;`check-agents-bootstrap.mjs` A6 上限 83,595):AGENTS.md 20,119、CLAUDE.md 3,857、meta-patterns.md 46,068、work-process.md 13,539。本包改後 work-process.md 13,671(+132):「合回點」那一句 864 → 847 bytes(−17),版本紀錄 v24 一列 +149(W1 每版一列、必附證據檔,不能省)。合計 83,715,超上限 120 —— 合回點 e203c5f51 的 CI `check:agents-bootstrap` A6 紅(本包交件時沒改上限;CI 修補時補這一節)。

**合回點(0.1.0-beta.168 pkg/b168,fable-scope 包 v24 改後)開場固定載入上限 = 83715 bytes**:照 A6 慣例釘回實量、不留空位。
